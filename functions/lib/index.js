"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.onTaskCreate = exports.riskCheck = exports.morningBrief = void 0;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
admin.initializeApp();
const db = admin.firestore();
// 1. morningBrief (Cloud Scheduler - Every day at 8:00 AM)
exports.morningBrief = functions.pubsub.schedule("0 8 * * *").onRun(async (context) => {
    console.log("Generating morning briefs for all users...");
    const usersSnapshot = await db.collection("users").get();
    for (const userDoc of usersSnapshot.docs) {
        const userId = userDoc.id;
        // In a real app, this would use Gemini to summarize the user's tasks
        // and send a push notification or email.
        console.log(`Morning brief for user ${userId} generated.`);
    }
    return null;
});
// 2. riskCheck (Cloud Scheduler - Every hour)
exports.riskCheck = functions.pubsub.schedule("0 * * * *").onRun(async (context) => {
    console.log("Running risk analysis on all pending tasks...");
    const tasksSnapshot = await db.collection("tasks")
        .where("status", "==", "todo")
        .where("urgency", ">=", 8)
        .get();
    for (const taskDoc of tasksSnapshot.docs) {
        const task = taskDoc.data();
        // In a real app, this would check if the task is overdue or at risk
        // and alert the user.
        console.log(`High risk task identified: ${task.title}`);
    }
    return null;
});
// 3. onTaskCreate (Firestore Trigger)
exports.onTaskCreate = functions.firestore
    .document("users/{userId}/tasks/{taskId}")
    .onCreate(async (snap, context) => {
    const newTask = snap.data();
    console.log("New task created, analyzing for decomposition...", newTask.title);
    // In a real app, this would use Gemini to break down large tasks
    // into subtasks automatically.
    if (newTask.cognitiveLoad === 'high') {
        console.log(`Task ${newTask.title} has high cognitive load, should be decomposed.`);
    }
    return null;
});
//# sourceMappingURL=index.js.map