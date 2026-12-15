const fs = require('fs');
const os = require('os');
const { MAX_BYTE_SIZE, MASTER_ALLOWLIST } = require('../utils/state');
const { byteSizeHandler } = require('../utils/responses');
const path = require('path');
const crypto = require('crypto');

const TEMP_UPLOAD_DIR = path.join(os.tmpdir(), 'zfa-uploads');

class multipartStreamParser {
    constructor(req, res) {
        this.req = req;
        this.res = res;
        this.accumulationBuffer = Buffer.alloc(0);
        this.parsedFields = {};
        this.activeFieldName = null;
        this.isFile = false;
        this.activeFileStream = null;
        this.activeFilePath = null;
        this.activeFileSize = 0;
        this.fileID = null;
        const contentType = this.req.headers['content-type'];
        const match = contentType ? contentType.match(/boundary=(.+)/) : null;
        this.boundaryMarker = match ? Buffer.from(`--${match[1]}`) : null;
        this.currentState = 'READING_BOUNDARY';
        this.resolvePromise = null;
        this.rejectPromise = null;
        this.settled = false;
    }

    startParsing() {
        return new Promise((resolve, reject) => {
            this.resolvePromise = (value) => {
                if (this.settled) return;
                this.settled = true;
                resolve(value);
            };
            this.rejectPromise = (error) => {
                if (this.settled) return;
                this.settled = true;
                reject(error);
            };

            if (!this.boundaryMarker) {
                this.rejectPromise(new Error('Missing multipart boundary'));
                return;
            }

            let dataLength = 0;
            this.req.on('data', (chunk) => {
                dataLength += chunk.length;
                if (dataLength > MAX_BYTE_SIZE) {
                    byteSizeHandler(this.req, this.res);
                    this.rejectPromise(new Error('Payload execution limit exceeded'));
                    this.activeFileStream?.destroy();
                    if (this.activeFilePath) fs.promises.unlink(this.activeFilePath).catch(() => {});
                    return;
                }
                this.accumulationBuffer = Buffer.concat([this.accumulationBuffer, chunk]);
                this._runStateEngine();
            });

            this.req.on('end', () => {
                // A file stream may still be flushing its final bytes after the request ends.
                if (!this.settled && this.currentState !== 'WRITING_BODY') {
                    this.rejectPromise(new Error('Incomplete multipart payload'));
                }
            });
            this.req.on('error', (err) => this.rejectPromise(err));
        });
    }

    _runStateEngine() {
        let processing = true;
        while (processing && !this.settled) {
            if (this.currentState === 'READING_BOUNDARY') {
                this.currentState = 'READING_HEADERS';
            } else if (this.currentState === 'READING_HEADERS') {
                const headerGap = Buffer.from('\r\n\r\n');
                const headerGapIndex = this.accumulationBuffer.indexOf(headerGap);
                if (headerGapIndex === -1) {
                    processing = false;
                    continue;
                }

                const headerText = this.accumulationBuffer.subarray(0, headerGapIndex).toString('utf-8');
                const nameMatch = headerText.match(/name="([^"]+)"/);
                this.activeFieldName = nameMatch ? nameMatch[1] : null;
                const fileNameMatch = headerText.match(/filename="([^"]+)"/);

                if (fileNameMatch) {
                    this.isFile = true;
                    const ext = path.extname(fileNameMatch[1]).toLowerCase();
                    if (!this._checkExtName(ext)) {
                        this.rejectPromise(new Error('Unexpected file format'));
                        processing = false;
                        continue;
                    }
                    fs.mkdirSync(TEMP_UPLOAD_DIR, { recursive: true });
                    this.fileID = `ZFA-${crypto.randomUUID()}${ext}`;
                    this.activeFilePath = path.join(TEMP_UPLOAD_DIR, this.fileID);
                    this.activeFileStream = fs.createWriteStream(this.activeFilePath);
                    this.activeFileStream.on('error', (error) => this.rejectPromise(error));
                } else {
                    this.isFile = false;
                    this.activeFileStream = null;
                    this.activeFilePath = null;
                    this.fileID = null;
                }

                this.accumulationBuffer = this.accumulationBuffer.subarray(headerGapIndex + headerGap.length);
                this.currentState = 'READING_BODY';
            } else if (this.currentState === 'READING_BODY') {
                const nextBoundaryIndex = this.accumulationBuffer.indexOf(this.boundaryMarker);
                if (nextBoundaryIndex === -1) {
                    // Keep a boundary-sized tail in memory in case the marker spans chunks.
                    const safeLength = Math.max(0, this.accumulationBuffer.length - this.boundaryMarker.length - 4);
                    if (safeLength > 0) {
                        const bodyBytes = this.accumulationBuffer.subarray(0, safeLength);
                        if (this.isFile) {
                            this.activeFileSize += bodyBytes.length;
                            this.activeFileStream.write(bodyBytes);
                        } else {
                            this.parsedFields[this.activeFieldName] = (this.parsedFields[this.activeFieldName] || '') + bodyBytes.toString('utf-8');
                        }
                        this.accumulationBuffer = this.accumulationBuffer.subarray(safeLength);
                    }
                    processing = false;
                    continue;
                }

                const bodyBytes = this.accumulationBuffer.subarray(0, Math.max(0, nextBoundaryIndex - 2));
                if (this.isFile) {
                    this.currentState = 'WRITING_BODY';
                    this.activeFileSize += bodyBytes.length;
                    this.activeFileStream.end(bodyBytes, () => {
                        this.parsedFields[this.activeFieldName] = 'file saved successfully';
                        this._lookAhead(nextBoundaryIndex);
                        this._runStateEngine();
                    });
                    processing = false;
                } else {
                    this.parsedFields[this.activeFieldName] = bodyBytes.toString('utf-8');
                    this._lookAhead(nextBoundaryIndex);
                }
            } else if (this.currentState === 'WRITING_BODY') {
                processing = false;
            } else if (this.currentState === 'FINISHED') {
                processing = false;
            } else {
                this.rejectPromise(new Error('Invalid multipart parser state'));
                processing = false;
            }
        }
    }

    _lookAhead(nextBoundaryIndex) {
        const afterBoundary = nextBoundaryIndex + this.boundaryMarker.length;
        const lookAhead = this.accumulationBuffer.subarray(afterBoundary, afterBoundary + 2);
        if (lookAhead.toString() === '--') {
            this.currentState = 'FINISHED';
            this.accumulationBuffer = Buffer.alloc(0);
            this.resolvePromise({
                filepath: this.activeFilePath,
                id: this.fileID,
                size: this.activeFileSize,
                fields: this.parsedFields,
            });
        } else {
            this.accumulationBuffer = this.accumulationBuffer.subarray(afterBoundary + 2);
            this.currentState = 'READING_HEADERS';
        }
    }

    _checkExtName(ext) {
        return MASTER_ALLOWLIST.includes(ext);
    }
}

module.exports = multipartStreamParser;
