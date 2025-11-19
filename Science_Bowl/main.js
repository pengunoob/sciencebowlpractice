// Game state
let gameMode = null;
let currentQuestion = null;
let currentAnswer = null;
let currentQuestionType = null;
let isMultipleChoice = false;
let choices = {};
let player1Score = 0;
let player2Score = 0;
let currentPlayer = 1;
let timerInterval = null;
let timeLeft = 5;
let questionStarted = false;
let synth = window.speechSynthesis;
let currentUtterance = null;
let expectingBonus = false;  // Track if we should load a bonus next

// Online multiplayer state
let socket = null;
let roomCode = null;
let playerNumber = null;
let isOnlineMode = false;

// Questions storage
let questionsCache = [];
let tossupQuestions = [];
let bonusQuestions = [];

// Start the game
async function startGame(mode) {
    gameMode = mode;
    document.getElementById('modeSelection').style.display = 'none';
    document.getElementById('loading').style.display = 'block';
    
    // Load questions from JSON file
    try {
        const response = await fetch('questions.json');
        questionsCache = await response.json();
        
        // Separate toss-ups and bonuses
        tossupQuestions = questionsCache.filter(q => q.type === 'toss-up');
        bonusQuestions = questionsCache.filter(q => q.type === 'bonus');
        
        document.getElementById('loading').style.display = 'none';
        document.getElementById('gameArea').style.display = 'block';
        
        if (mode === 'two-player') {
            document.getElementById('player2Info').style.display = 'block';
        }
        
        showStatus(`Questions loaded! (${questionsCache.length} questions available)`);
    } catch (error) {
        alert('Error loading questions. Make sure questions.json exists!');
        backToMenu();
    }
}

// Load a new question
async function loadQuestion() {
    stopSpeaking();
    
    // Get question from local cache
    let questionPool;
    if (expectingBonus && bonusQuestions.length > 0) {
        questionPool = bonusQuestions;
    } else {
        questionPool = tossupQuestions.length > 0 ? tossupQuestions : questionsCache;
    }
    
    if (questionPool.length === 0) {
        alert('No questions available!');
        return;
    }
    
    const data = questionPool[Math.floor(Math.random() * questionPool.length)];
    
    // If online mode, only host loads and broadcasts question
    if (isOnlineMode) {
        socket.emit('start-question', {
            question: data.question,
            answer: data.answer,
            type: data.type,
            multiple_choice: data.multiple_choice,
            choices: data.choices || {}
        });
        return;
    }
    
    // Local mode continues as before
    currentQuestion = data.question;
    currentAnswer = data.answer;
    currentQuestionType = data.type;
    isMultipleChoice = data.multiple_choice;
    choices = data.choices || {};
    questionStarted = true;
    
    // Set timer based on question type
    timeLeft = currentQuestionType === 'bonus' ? 20 : 5;
    updateTimerDisplay();
    
    // Disable start button, enable buzz button
    document.getElementById('startQuestionBtn').disabled = true;
    document.getElementById('buzzBtn').disabled = false;
    document.getElementById('speakBtn').disabled = false;
    
    const questionTypeLabel = currentQuestionType === 'bonus' ? 'BONUS' : 'TOSS-UP';
    const mcLabel = isMultipleChoice ? ' (Multiple Choice)' : '';
    showStatus(`🎙️ ${questionTypeLabel}${mcLabel} question is being read...`);
    
    // Speak the question using TTS
    // Timer will start when speaking finishes
    speakQuestion();
    
    // Reset bonus expectation after loading
    expectingBonus = false;
}

// Text-to-speech for question
function speakQuestion() {
    if (synth.speaking) {
        synth.cancel();
    }
    
    currentUtterance = new SpeechSynthesisUtterance(currentQuestion);
    currentUtterance.rate = 0.9;
    currentUtterance.pitch = 1.0;
    currentUtterance.volume = 1.0;
    
    // Start timer when speaking finishes
    currentUtterance.onend = function() {
        if (questionStarted && !timerInterval) {
            showStatus('⏱️ Timer started! Buzz in to answer.');
            startTimer();
        }
    };
    
    synth.speak(currentUtterance);
}

// Repeat question
function repeatQuestion() {
    if (currentQuestion && questionStarted) {
        // Stop timer while repeating
        stopTimer();
        showStatus('🔊 Repeating question...');
        speakQuestion();
    }
}

// Stop speaking
function stopSpeaking() {
    if (synth.speaking) {
        synth.cancel();
    }
}

// Buzz in
function buzz() {
    if (!questionStarted) return;
    
    // Online mode - emit buzz event
    if (isOnlineMode) {
        socket.emit('buzz');
        return;
    }
    
    // Local mode continues as before
    stopSpeaking();
    stopTimer();
    
    document.getElementById('buzzBtn').disabled = true;
    document.getElementById('answerArea').style.display = 'block';
    
    if (gameMode === 'two-player') {
        document.getElementById('currentPlayerText').textContent = `Player ${currentPlayer}'s Turn`;
    } else {
        document.getElementById('currentPlayerText').textContent = 'Your Turn';
    }
    
    // Show multiple choice buttons or text input
    if (isMultipleChoice && Object.keys(choices).length > 0) {
        displayMultipleChoiceButtons();
        document.getElementById('answerInput').style.display = 'none';
    } else {
        document.getElementById('answerInput').style.display = 'block';
        document.getElementById('answerInput').focus();
        // Hide multiple choice buttons if they exist
        const mcContainer = document.getElementById('multipleChoiceContainer');
        if (mcContainer) {
            mcContainer.style.display = 'none';
        }
    }
    
    // Start 5-second timer for answering
    timeLeft = 5;
    updateTimerDisplay();
    showStatus(`⏱️ You have 5 seconds to answer!`);
    startTimer();
}

function displayMultipleChoiceButtons() {
    const answerArea = document.getElementById('answerArea');
    
    // Remove existing MC container if any
    let mcContainer = document.getElementById('multipleChoiceContainer');
    if (mcContainer) {
        mcContainer.remove();
    }
    
    // Create new container
    mcContainer = document.createElement('div');
    mcContainer.id = 'multipleChoiceContainer';
    mcContainer.className = 'multiple-choice-container';
    
    // Create buttons for each choice - only show letter, not answer text
    for (const [letter, text] of Object.entries(choices)) {
        const button = document.createElement('button');
        button.className = 'choice-btn';
        button.innerHTML = `<strong>${letter}</strong>`;
        button.onclick = () => selectChoice(letter);
        mcContainer.appendChild(button);
    }
    
    // Insert before submit button
    const submitBtn = answerArea.querySelector('.btn-submit');
    answerArea.insertBefore(mcContainer, submitBtn);
}

// Start timer
function startTimer() {
    // Timer already set based on question type in loadQuestion()
    updateTimerDisplay();
    
    timerInterval = setInterval(() => {
        timeLeft--;
        updateTimerDisplay();
        
        if (timeLeft <= 0) {
            stopTimer();
            handleTimeout();
        }
    }, 1000);
}

// Stop timer
function stopTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

// Update timer display
function updateTimerDisplay() {
    document.getElementById('timer').textContent = timeLeft;
}

// Handle timeout
function handleTimeout() {
    stopSpeaking();
    showFeedback(`⏰ Time's up! The answer was: ${currentAnswer}`, 'incorrect');
    
    if (gameMode === 'two-player') {
        // Switch to other player
        currentPlayer = currentPlayer === 1 ? 2 : 1;
    }
    
    expectingBonus = false;  // No bonus if timed out
    resetQuestion();
}

// Select a multiple choice answer
function selectChoice(letter) {
    // Highlight selected button
    const buttons = document.querySelectorAll('.choice-btn');
    buttons.forEach(btn => btn.classList.remove('selected'));
    event.target.classList.add('selected');
    
    // Set the answer input to the selected letter
    document.getElementById('answerInput').value = letter;
}

// Submit answer
async function submitAnswer() {
    const userAnswer = document.getElementById('answerInput').value.trim();
    
    if (!userAnswer) {
        alert('Please enter an answer!');
        return;
    }
    
    stopTimer();
    stopSpeaking();
    
    // Check answer locally
    const isCorrect = checkAnswer(userAnswer, currentAnswer);
    const points = currentQuestionType === 'bonus' ? 10 : 4;
    
    // Online mode - emit answer to server
    if (isOnlineMode) {
        socket.emit('submit-answer', {
            answer: userAnswer,
            correctAnswer: currentAnswer,
            isCorrect: isCorrect,
            questionType: currentQuestionType,
            points: points
        });
        return;
    }
    
    // Local mode continues as before
    if (isCorrect) {
        // Correct answer - award points based on question type
        if (gameMode === 'two-player') {
            if (currentPlayer === 1) {
                player1Score += points;
            } else {
                player2Score += points;
            }
        } else {
            player1Score += points;
        }
        
        updateScores();
        
        // If it was a toss-up, expect a bonus next
        if (currentQuestionType === 'toss-up') {
            expectingBonus = true;
            showFeedback(`✅ Correct! (+${points} pts) The answer was: ${currentAnswer}. Get ready for a BONUS question!`, 'correct');
        } else {
            showFeedback(`✅ Correct! (+${points} pts) The answer was: ${currentAnswer}`, 'correct');
        }
    } else {
        // Incorrect answer
        if (gameMode === 'two-player') {
            // Deduct points and switch player (only for toss-ups)
            if (currentQuestionType === 'toss-up') {
                if (currentPlayer === 1) {
                    player1Score = Math.max(0, player1Score - 4);
                    currentPlayer = 2;
                } else {
                    player2Score = Math.max(0, player2Score - 4);
                    currentPlayer = 1;
                }
                updateScores();
            }
        }
        
        showFeedback(`❌ Incorrect! The correct answer was: ${currentAnswer}`, 'incorrect');
        expectingBonus = false;  // No bonus if answer is wrong
    }
    
    resetQuestion();
}

// Local answer checking function
function checkAnswer(userAnswer, correctAnswer) {
    userAnswer = userAnswer.trim().toLowerCase();
    correctAnswer = correctAnswer.trim().toLowerCase();
    
    if (!userAnswer) return false;
    
    // Normalize - remove punctuation and extra spaces
    const userClean = userAnswer.replace(/[^\w\s]/g, '').toLowerCase();
    const correctClean = correctAnswer.replace(/[^\w\s]/g, '').toLowerCase();
    
    // Remove common words
    const commonWords = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'is', 'are', 'be']);
    const userWords = new Set(userClean.split(/\s+/).filter(w => !commonWords.has(w)));
    const correctWords = new Set(correctClean.split(/\s+/).filter(w => !commonWords.has(w)));
    
    // Exact match
    if (userClean === correctClean) return true;
    
    // Single letter answers (multiple choice)
    if (userAnswer.length === 1 && correctAnswer.length === 1) {
        return userAnswer.toUpperCase() === correctAnswer.toUpperCase();
    }
    
    // Prefix matching
    if (correctClean.startsWith(userClean) && userClean.length > 2) return true;
    
    // Word overlap matching - if 60% or more words match
    if (userWords.size > 0 && correctWords.size > 0) {
        const overlap = [...userWords].filter(w => correctWords.has(w)).length;
        const total = Math.min(userWords.size, correctWords.size);
        if (overlap / total >= 0.6) return true;
    }
    
    // Substring matching
    if (userClean.length > 3 && correctClean.includes(userClean)) return true;
    if (correctClean.length > 3 && userClean.includes(correctClean)) return true;
    
    return false;
}

// Skip question
function skipQuestion() {
    stopTimer();
    stopSpeaking();
    
    if (isOnlineMode) {
        socket.emit('skip-question');
        return;
    }
    
    showFeedback(`⏭️ Question skipped. The answer was: ${currentAnswer}`, 'skip');
    expectingBonus = false;  // No bonus if skipped
    resetQuestion();
}

// Reset question state
function resetQuestion() {
    setTimeout(() => {
        questionStarted = false;
        currentQuestion = null;
        currentAnswer = null;
        currentQuestionType = null;
        isMultipleChoice = false;
        choices = {};
        
        document.getElementById('startQuestionBtn').disabled = false;
        document.getElementById('buzzBtn').disabled = true;
        document.getElementById('speakBtn').disabled = true;
        document.getElementById('answerArea').style.display = 'none';
        document.getElementById('answerInput').value = '';
        document.getElementById('answerInput').style.display = 'block';
        document.getElementById('feedback').innerHTML = '';
        
        // Remove multiple choice container
        const mcContainer = document.getElementById('multipleChoiceContainer');
        if (mcContainer) {
            mcContainer.remove();
        }
        
        showStatus('Press "Start Question" for the next question');
        
        timeLeft = 5;
        updateTimerDisplay();
    }, 4000);
}

// Update scores
function updateScores() {
    document.getElementById('player1Score').textContent = player1Score;
    document.getElementById('player2Score').textContent = player2Score;
}

// Show status message
function showStatus(message) {
    document.getElementById('questionStatus').innerHTML = `<p>${message}</p>`;
}

// Show feedback
function showFeedback(message, type) {
    const feedback = document.getElementById('feedback');
    feedback.innerHTML = `<p class="feedback-${type}">${message}</p>`;
}

// Back to menu
function backToMenu() {
    stopTimer();
    stopSpeaking();
    
    // Reset game state
    gameMode = null;
    player1Score = 0;
    player2Score = 0;
    currentPlayer = 1;
    questionStarted = false;
    expectingBonus = false;
    
    updateScores();
    
    document.getElementById('gameArea').style.display = 'none';
    document.getElementById('loading').style.display = 'none';
    document.getElementById('modeSelection').style.display = 'block';
    document.getElementById('player2Info').style.display = 'none';
    document.getElementById('answerArea').style.display = 'none';
    document.getElementById('feedback').innerHTML = '';
}

// Allow Enter key to submit answer
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('answerInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            submitAnswer();
        }
    });
    
    // Initialize Socket.IO connection
    if (typeof io !== 'undefined') {
        // Change this URL to your deployed server URL after deploying to Render/Railway
        const serverUrl = window.location.hostname === 'localhost' 
            ? 'http://localhost:3000' 
            : 'https://your-app-name.onrender.com'; // UPDATE THIS!
        
        socket = io(serverUrl);
        setupSocketListeners();
    }
});

// ===== ONLINE MULTIPLAYER FUNCTIONS =====

function setupSocketListeners() {
    // Room created
    socket.on('room-created', (data) => {
        roomCode = data.roomCode;
        playerNumber = data.playerNumber;
        isOnlineMode = true;
        
        document.getElementById('onlineMenu').style.display = 'none';
        document.getElementById('roomLobby').style.display = 'block';
        document.getElementById('roomCodeDisplay').textContent = roomCode;
        document.getElementById('lobbyStatus').textContent = 'Waiting for player 2 to join...';
    });
    
    // Room joined
    socket.on('room-joined', (data) => {
        roomCode = data.roomCode;
        playerNumber = data.playerNumber;
        isOnlineMode = true;
        
        document.getElementById('onlineMenu').style.display = 'none';
        startOnlineGame();
    });
    
    // Player joined (for host)
    socket.on('player-joined', (data) => {
        document.getElementById('player2Status').innerHTML = '✅ Player 2: Connected';
        document.getElementById('lobbyStatus').textContent = 'Both players connected! Starting game...';
        
        setTimeout(() => {
            startOnlineGame();
        }, 2000);
    });
    
    // Room error
    socket.on('room-error', (message) => {
        alert(message);
    });
    
    // Question started (received by both players)
    socket.on('question-started', (data) => {
        currentQuestion = data.question;
        currentAnswer = data.answer;
        currentQuestionType = data.type;
        isMultipleChoice = data.multiple_choice;
        choices = data.choices || {};
        questionStarted = true;
        
        timeLeft = currentQuestionType === 'bonus' ? 20 : 5;
        updateTimerDisplay();
        
        document.getElementById('startQuestionBtn').disabled = true;
        document.getElementById('buzzBtn').disabled = false;
        document.getElementById('speakBtn').disabled = false;
        
        const questionTypeLabel = currentQuestionType === 'bonus' ? 'BONUS' : 'TOSS-UP';
        const mcLabel = isMultipleChoice ? ' (Multiple Choice)' : '';
        showStatus(`🎙️ ${questionTypeLabel}${mcLabel} question is being read...`);
        
        speakQuestion();
    });
    
    // Player buzzed
    socket.on('player-buzzed', (data) => {
        const buzzedPlayer = data.playerNumber;
        
        if (buzzedPlayer === playerNumber) {
            // This player buzzed - show answer area
            stopSpeaking();
            stopTimer();
            
            document.getElementById('buzzBtn').disabled = true;
            document.getElementById('answerArea').style.display = 'block';
            document.getElementById('currentPlayerText').textContent = `Your Turn`;
            
            if (isMultipleChoice && Object.keys(choices).length > 0) {
                displayMultipleChoiceButtons();
                document.getElementById('answerInput').style.display = 'none';
            } else {
                document.getElementById('answerInput').style.display = 'block';
                document.getElementById('answerInput').focus();
                const mcContainer = document.getElementById('multipleChoiceContainer');
                if (mcContainer) {
                    mcContainer.style.display = 'none';
                }
            }
            
            timeLeft = 5;
            updateTimerDisplay();
            showStatus(`⏱️ You have 5 seconds to answer!`);
            startTimer();
        } else {
            // Other player buzzed
            stopSpeaking();
            stopTimer();
            showStatus(`⏱️ Player ${buzzedPlayer} is answering...`);
            document.getElementById('buzzBtn').disabled = true;
        }
    });
    
    // Answer result (received by both players)
    socket.on('answer-result', (data) => {
        player1Score = data.gameState.player1Score;
        player2Score = data.gameState.player2Score;
        currentPlayer = data.gameState.currentPlayer;
        updateScores();
        
        const answeringPlayer = data.playerNumber;
        const points = data.isCorrect ? (currentQuestionType === 'bonus' ? 10 : 4) : 0;
        
        if (data.isCorrect) {
            if (currentQuestionType === 'toss-up') {
                expectingBonus = true;
                showFeedback(`✅ Player ${answeringPlayer} is correct! (+${points} pts) Answer: ${data.correctAnswer}. Get ready for a BONUS!`, 'correct');
            } else {
                showFeedback(`✅ Player ${answeringPlayer} is correct! (+${points} pts) Answer: ${data.correctAnswer}`, 'correct');
            }
        } else {
            showFeedback(`❌ Player ${answeringPlayer} is incorrect! Correct answer: ${data.correctAnswer}`, 'incorrect');
            expectingBonus = false;
        }
        
        resetQuestion();
    });
    
    // Question skipped
    socket.on('question-skipped', () => {
        expectingBonus = false;
        showFeedback(`⏭️ Question skipped.`, 'skip');
        resetQuestion();
    });
    
    // Question reset
    socket.on('question-reset', () => {
        // Handled by resetQuestion() function
    });
    
    // Player disconnected
    socket.on('player-disconnected', (data) => {
        alert(`Player ${data.playerNumber} disconnected!`);
        backToMenu();
    });
}

function showOnlineMenu() {
    document.getElementById('modeSelection').style.display = 'none';
    document.getElementById('onlineMenu').style.display = 'block';
}

function backToModeSelection() {
    document.getElementById('onlineMenu').style.display = 'none';
    document.getElementById('modeSelection').style.display = 'block';
}

function createRoom() {
    if (socket && socket.connected) {
        socket.emit('create-room');
    } else {
        alert('Connection error. Please refresh the page.');
    }
}

async function joinRoom() {
    const code = document.getElementById('roomCodeInput').value.trim().toUpperCase();
    
    if (!code) {
        alert('Please enter a room code');
        return;
    }
    
    if (socket && socket.connected) {
        socket.emit('join-room', code);
    } else {
        alert('Connection error. Please refresh the page.');
    }
}

function leaveRoom() {
    if (socket) {
        socket.disconnect();
        socket.connect();
        setupSocketListeners();
    }
    
    isOnlineMode = false;
    roomCode = null;
    playerNumber = null;
    
    document.getElementById('roomLobby').style.display = 'none';
    document.getElementById('modeSelection').style.display = 'block';
}

async function startOnlineGame() {
    gameMode = 'online';
    isOnlineMode = true;
    
    document.getElementById('roomLobby').style.display = 'none';
    document.getElementById('loading').style.display = 'block';
    
    try {
        const response = await fetch('questions.json');
        questionsCache = await response.json();
        
        tossupQuestions = questionsCache.filter(q => q.type === 'toss-up');
        bonusQuestions = questionsCache.filter(q => q.type === 'bonus');
        
        document.getElementById('loading').style.display = 'none';
        document.getElementById('gameArea').style.display = 'block';
        document.getElementById('player2Info').style.display = 'block';
        
        // Update player labels
        if (playerNumber === 1) {
            document.getElementById('player1Info').querySelector('h3').textContent = 'You (P1)';
            document.getElementById('player2Info').querySelector('h3').textContent = 'Opponent (P2)';
        } else {
            document.getElementById('player1Info').querySelector('h3').textContent = 'Opponent (P1)';
            document.getElementById('player2Info').querySelector('h3').textContent = 'You (P2)';
        }
        
        showStatus(`Room: ${roomCode} | You are Player ${playerNumber} | Questions loaded!`);
    } catch (error) {
        alert('Error loading questions. Please try again.');
        leaveRoom();
    }
}
