const { status200 } = require("../utils/responses");
const { WORKOUTS_DB, WORKOUTS_DB_FILE, USERS_DB } = require("../utils/state");
const {getRequestData, sanitizeWorkoutLogs} = require('../utils/parser');
const crypto = require('crypto');
const { writeToDB } = require("../utils/db");
const AppError = require("../middleware/AppError");
const {ObjectId} = require('mongodb')


async function getWorkouts({ req, res, db }) {
    const { user } = req;
    const workouts = [];

    const workoutArr = await db.workouts.find({
        $or: [
            { author: user._id },
            { 'sharedWith.id': user._id }
        ]
    }).toArray();

    for (const workout of workoutArr) {
        const isAuthor = workout.author.equals(user._id);

        // Owners always have access to their workouts.
        if (!isAuthor) {
            const shared = workout.sharedWith.find(
                item => item.id.equals(user._id)
            );

            if (!shared) continue;

            // Check sharing expiration.
            const isExpired =
                Date.now() >= shared.createdAt.getTime() + shared.lifespan;

            if (isExpired) {
                await db.workouts.updateOne(
                    { _id: workout._id },
                    {
                        $pull: {
                            sharedWith: { id: user._id }
                        }
                    }
                );

                continue;
            }
        }

        // Prepare workout for frontend.
        const { _id, ...rest } = workout;
        workouts.push({
            id: _id,
            ...rest
        });
    }

    return status200(res, () => JSON.stringify({
        success: true,
        workouts
    }));
}


async function createWorkout({req, res, db}) {
    const {user} = req;
    const {title, date, duration, effort, exercises, notes} = await sanitizeWorkoutLogs(req, res);
    const workout = {
        title,
        date,
        author: user._id,
        duration,
        effort,
        exercises,
        notes,
        sharedWith: []
    }
    await db.workouts.insertOne(workout);
    return status200(res, () => {
        return JSON.stringify({success: true, message: 'workout created successfully'});
    })
}

async function editWorkout({req, res, db}) {
    const {user, params} = req;
    const workout = await db.workouts.findOne({_id: new ObjectId(params.id)});
    if(!workout) {
        throw new AppError(404, 'resource not found...')
    }
    const result = await sanitizeWorkoutLogs(req, res);
    await db.workouts.updateOne({_id: workout._id}, {
        $set: {
            ...result
        }
    })
    return status200(res, () => {
        return JSON.stringify({success: true, message: ' workout updated successfully'})
    })
}
async function getSingleWorkout({req, res, db}) {
    const {params, user} = req;
    const workout = await db.workouts.findOne({_id: new ObjectId(params.id)});
    if(!workout) {
        throw new AppError(404, 'Resource not found');
    }
    //authenticate...
    const isAuthor = user._id.equals(workout.author);
    const isSharedWithUser = workout.sharedWith.some(sharedInfo => sharedInfo.id.equals(user._id));

    if(!isAuthor && !isSharedWithUser) {
        throw new AppError(403, 'Forbidden, user does not have access to this resource')
    }
    return status200(res, () => {
        return JSON.stringify({success: true, workout})
    })
}

async function deleteWorkout({req, res, db}) {
    const {params} = req;

    const result = await db.workouts.deleteOne({_id: new ObjectId(params.id)})
    if(result.deletedCount === 0) {
        throw new AppError(404, 'Resource not found');
    }
    return status200(res, () => {
        return JSON.stringify({success: true, message: 'Workout deleted Successfully'})
    })
}

//share
async function shareWorkout({req, res, db}) {
    const {params} = req;
    const {id} = params;
    const data = await getRequestData(req,res);
    console.log(data)
    const {userId, lifespan} = JSON.parse(data);
    const user = await db.users.findOne({_id: new ObjectId(userId)});
    if(!user) {
        throw new AppError(404, 'User not found');
    }
    const workout = await db.workouts.find({_id: new ObjectId(id)});
    if(!workout) {
        throw new AppError(404, 'Resource not found')
    }
    if(!workout.sharedWith) {
        workout.sharedWith = [];
    }
    const shareInfo = {
        id: userId,
        createdAt: Date.now(),
        lifespan: lifespan
    }
    workout.sharedWith.push(shareInfo);
    await db.workouts.updateOne({_id: workout._id}, {
        $set: {
            sharedWith: workout.sharedWith

        }
    });
     
    return status200(res, () => {
        JSON.stringify({success: true, message: 'Workout Shared successfully'});
    })
}

async function getSharedWorkout({req, res, db}) {
    const {params} = req
    const workout = await db.workouts.findOne({_id: new ObjectId(params.id)})
    status200(res, ()=> {
        return JSON.stringify({success: true, workout})
    })
}

module.exports = {getWorkouts, createWorkout, editWorkout, getSingleWorkout, deleteWorkout, shareWorkout, getSharedWorkout}