const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// Serve static files
app.use(express.static(__dirname));

// Game rooms storage
const rooms = new Map();

// Generate random room code
function generateRoomCode() {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
}

io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    // Create a new room
    socket.on('create-room', () => {
        const roomCode = generateRoomCode();
        rooms.set(roomCode, {
            players: [socket.id],
            host: socket.id,
            gameState: {
                player1Score: 0,
                player2Score: 0,
                currentPlayer: 1,
                questionStarted: false,
                currentQuestion: null,
                expectingBonus: false
            }
        });
        
        socket.join(roomCode);
        socket.roomCode = roomCode;
        socket.playerNumber = 1;
        
        socket.emit('room-created', { roomCode, playerNumber: 1 });
        console.log(`Room created: ${roomCode}`);
    });

    // Join an existing room
    socket.on('join-room', (roomCode) => {
        roomCode = roomCode.toUpperCase();
        const room = rooms.get(roomCode);
        
        if (!room) {
            socket.emit('room-error', 'Room not found');
            return;
        }
        
        if (room.players.length >= 2) {
            socket.emit('room-error', 'Room is full');
            return;
        }
        
        room.players.push(socket.id);
        socket.join(roomCode);
        socket.roomCode = roomCode;
        socket.playerNumber = 2;
        
        socket.emit('room-joined', { roomCode, playerNumber: 2 });
        
        // Notify host that player 2 joined
        io.to(room.host).emit('player-joined', { playerNumber: 2 });
        
        console.log(`Player joined room: ${roomCode}`);
    });

    // Start question
    socket.on('start-question', (data) => {
        const room = rooms.get(socket.roomCode);
        if (!room) return;
        
        room.gameState.questionStarted = true;
        room.gameState.currentQuestion = data.question;
        
        // Broadcast to both players
        io.to(socket.roomCode).emit('question-started', data);
    });

    // Player buzzed in
    socket.on('buzz', () => {
        const room = rooms.get(socket.roomCode);
        if (!room) return;
        
        // Broadcast who buzzed
        io.to(socket.roomCode).emit('player-buzzed', { 
            playerNumber: socket.playerNumber 
        });
    });

    // Answer submitted
    socket.on('submit-answer', (data) => {
        const room = rooms.get(socket.roomCode);
        if (!room) return;
        
        // Update game state
        if (data.isCorrect) {
            if (socket.playerNumber === 1) {
                room.gameState.player1Score += data.points;
            } else {
                room.gameState.player2Score += data.points;
            }
            
            if (data.questionType === 'toss-up') {
                room.gameState.expectingBonus = true;
            }
        } else {
            // Wrong answer on toss-up
            if (data.questionType === 'toss-up') {
                if (socket.playerNumber === 1) {
                    room.gameState.player1Score = Math.max(0, room.gameState.player1Score - 4);
                    room.gameState.currentPlayer = 2;
                } else {
                    room.gameState.player2Score = Math.max(0, room.gameState.player2Score - 4);
                    room.gameState.currentPlayer = 1;
                }
            }
            room.gameState.expectingBonus = false;
        }
        
        // Broadcast result to both players
        io.to(socket.roomCode).emit('answer-result', {
            playerNumber: socket.playerNumber,
            isCorrect: data.isCorrect,
            answer: data.answer,
            correctAnswer: data.correctAnswer,
            gameState: room.gameState
        });
    });

    // Question skipped
    socket.on('skip-question', () => {
        const room = rooms.get(socket.roomCode);
        if (!room) return;
        
        room.gameState.expectingBonus = false;
        io.to(socket.roomCode).emit('question-skipped');
    });

    // Reset question
    socket.on('reset-question', () => {
        const room = rooms.get(socket.roomCode);
        if (!room) return;
        
        room.gameState.questionStarted = false;
        room.gameState.currentQuestion = null;
        
        io.to(socket.roomCode).emit('question-reset');
    });

    // Disconnect
    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        
        if (socket.roomCode) {
            const room = rooms.get(socket.roomCode);
            if (room) {
                // Notify other player
                io.to(socket.roomCode).emit('player-disconnected', {
                    playerNumber: socket.playerNumber
                });
                
                // Remove room if host left
                if (room.host === socket.id) {
                    rooms.delete(socket.roomCode);
                    console.log(`Room deleted: ${socket.roomCode}`);
                } else {
                    // Remove player from room
                    room.players = room.players.filter(id => id !== socket.id);
                }
            }
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
