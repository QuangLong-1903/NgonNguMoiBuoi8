var express = require('express');
var router = express.Router();
let mongoose = require('mongoose');
let { checkLogin } = require('../utils/authHandler.js');
let messageModel = require('../schemas/messages');

router.get('/', checkLogin, async function (req, res, next) {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.userId)) {
            res.status(400).send({ message: 'user hien tai khong hop le' });
            return;
        }

        let currentUserId = new mongoose.Types.ObjectId(req.userId);
        let result = await messageModel.aggregate([
            {
                $match: {
                    $or: [
                        { from: currentUserId },
                        { to: currentUserId }
                    ]
                }
            },
            {
                $addFields: {
                    partnerId: {
                        $cond: [
                            { $eq: ['$from', currentUserId] },
                            '$to',
                            '$from'
                        ]
                    }
                }
            },
            {
                $sort: {
                    createdAt: -1,
                    _id: -1
                }
            },
            {
                $group: {
                    _id: '$partnerId',
                    message: { $first: '$$ROOT' }
                }
            },
            {
                $replaceRoot: {
                    newRoot: '$message'
                }
            },
            {
                $sort: {
                    createdAt: -1,
                    _id: -1
                }
            }
        ]);
        res.send(result);
    } catch (err) {
        res.status(400).send({ message: err.message });
    }
});

router.get('/:userID', checkLogin, async function (req, res, next) {
    try {
        let currentUserId = req.userId;
        let targetUserId = req.params.userID;

        if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
            res.status(400).send({ message: 'userID khong hop le' });
            return;
        }

        let messages = await messageModel.find({
            $or: [
                { from: currentUserId, to: targetUserId },
                { from: targetUserId, to: currentUserId }
            ]
        }).sort({ createdAt: 1, _id: 1 });

        res.send(messages);
    } catch (err) {
        res.status(400).send({ message: err.message });
    }
});

router.post('/', checkLogin, async function (req, res, next) {
    try {
        let { to, messageContent } = req.body;

        if (!mongoose.Types.ObjectId.isValid(to)) {
            res.status(400).send({ message: 'to khong hop le' });
            return;
        }

        if (!messageContent || !['file', 'text'].includes(messageContent.type)) {
            res.status(400).send({ message: 'messageContent.type phai la file hoac text' });
            return;
        }

        if (typeof messageContent.text !== 'string' || !messageContent.text.trim()) {
            res.status(400).send({ message: 'messageContent.text khong duoc rong' });
            return;
        }

        let newMessage = new messageModel({
            from: req.userId,
            to: to,
            messageContent: {
                type: messageContent.type,
                text: messageContent.text.trim()
            }
        });

        let result = await newMessage.save();
        res.send(result);
    } catch (err) {
        res.status(400).send({ message: err.message });
    }
});

module.exports = router;
