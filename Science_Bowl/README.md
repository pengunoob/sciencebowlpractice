# Science Bowl Quiz Application

An interactive quiz application that web scrapes Science Bowl questions from the official DOE website, reads them aloud using text-to-speech, and allows players to compete in single or two-player mode.

## Features

- 🎙️ **Text-to-Speech**: Questions are read aloud using browser TTS
- 🔔 **Buzz-in System**: Players can buzz in to answer questions
- ⏱️ **Timed Questions**: 10-second timer for each question
- 👥 **Two Game Modes**: Single player or competitive two-player mode
- 🧪 **Real Science Bowl Questions**: Scraped from official DOE Middle School sample questions
- 📊 **Score Tracking**: Points awarded for correct answers, deducted for incorrect ones

## Setup Instructions

### Prerequisites
- Python 3.7 or higher
- Modern web browser (Chrome, Firefox, Edge, etc.)

### Installation

1. **Install Python dependencies**:
```bash
pip install -r requirements.txt
```

2. **Start the Flask backend**:
```bash
python main.py
```

The server will start on `http://localhost:5000`

3. **Open the web application**:
Simply open `index.html` in your web browser, or use a local server:
```bash
# Using Python's built-in HTTP server (in a new terminal)
python -m http.server 8000
```
Then navigate to `http://localhost:8000`

## How to Play

### Single Player Mode
1. Click "Single Player" on the start screen
2. Wait for questions to load from the Science Bowl website
3. Click "Start Question" to begin
4. The question will be read aloud automatically
5. Click "🔔 Buzz In" when you're ready to answer
6. Type your answer and press Enter or click "Submit Answer"
7. Earn 4 points for correct answers!

### Two Player Mode
1. Click "Two Player" on the start screen
2. Players take turns answering questions
3. Correct answer: +4 points
4. Incorrect answer: -4 points and the turn passes to the other player
5. First to reach the target score wins!

### Controls
- **Start Question**: Loads and reads a new question
- **🔔 Buzz In**: Stop the question reading and answer
- **🔊 Repeat Question**: Hear the question again
- **Skip Question**: Move to the next question
- **Back to Menu**: Return to mode selection

## Game Rules

- Each question has a 10-second timer
- Questions are read aloud - you cannot see the text!
- Buzz in at any time during the question
- Press Enter or click Submit to submit your answer
- In two-player mode, wrong answers pass the turn to the opponent

## Technical Details

### Backend (main.py)
- Flask web server with CORS enabled
- Web scrapes PDF links from the DOE Science Bowl website
- Parses Science Bowl questions from PDF files using PyPDF2
- Provides REST API endpoints for question loading and answer checking
- Implements fuzzy answer matching for flexible answer checking

### Frontend (HTML/CSS/JS)
- Responsive design with gradient background
- Web Speech Synthesis API for text-to-speech
- Real-time score tracking
- Timer countdown with visual feedback
- Smooth transitions and animations

## Troubleshooting

**"Error connecting to server"**
- Make sure the Python backend is running (`python main.py`)
- Check that port 5000 is not blocked by firewall

**"Failed to load questions"**
- Check your internet connection
- The DOE website might be temporarily unavailable
- PDF parsing might fail for some files (normal, app will retry with others)

**TTS not working**
- Ensure your browser supports Web Speech API
- Check browser audio permissions
- Increase system volume

## Credits

Questions sourced from the U.S. Department of Energy Office of Science National Science Bowl®
Website: https://science.osti.gov/wdts/nsb/

## License

For educational purposes only. Science Bowl questions are property of the U.S. Department of Energy.
