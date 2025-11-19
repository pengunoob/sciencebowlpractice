from flask import Flask, jsonify, request
from flask_cors import CORS
import requests
from bs4 import BeautifulSoup
import PyPDF2
import io
import random
import re

app = Flask(__name__)
CORS(app)

# Cache for questions
questions_cache = []

def extract_pdf_links():
    """Extract PDF links from the Science Bowl website"""
    url = "https://science.osti.gov/wdts/nsb/Regional-Competitions/Resources/MS-Sample-Questions"
    
    # Hardcoded backup links in case web scraping fails
    backup_links = [
        "https://science.osti.gov/-/media/wdts/nsb/pdf/MS-Sample-Questions/Sample-Set-12/MSRound-1.pdf",
        "https://science.osti.gov/-/media/wdts/nsb/pdf/MS-Sample-Questions/Sample-Set-12/MSRound-2.pdf",
        "https://science.osti.gov/-/media/wdts/nsb/pdf/MS-Sample-Questions/Sample-Set-12/MSRound-3.pdf",
        "https://science.osti.gov/-/media/wdts/nsb/pdf/MS-Sample-Questions/Sample-Set-13/2019-NSB-MSR-Round-1A.pdf",
        "https://science.osti.gov/-/media/wdts/nsb/pdf/MS-Sample-Questions/Sample-Set-13/2019-NSB-MSR-Round-2A.pdf",
        "https://science.osti.gov/-/media/wdts/nsb/pdf/MS-Sample-Questions/Sample-Set-14/2020-MS-Rd1.pdf",
        "https://science.osti.gov/-/media/wdts/nsb/pdf/MS-Sample-Questions/Sample-Set-14/2020-MS-Rd2.pdf",
        "https://science.osti.gov/-/media/wdts/nsb/pdf/MS-Sample-Questions/Sample-Set-15/Set-1-MS-2021.pdf",
    ]
    
    try:
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
        response = requests.get(url, timeout=10, headers=headers)
        soup = BeautifulSoup(response.content, 'html.parser')
        
        pdf_links = []
        for link in soup.find_all('a', href=True):
            href = link['href']
            if '.pdf' in href.lower() and ('MS-Sample-Questions' in href or 'ms-sample-questions' in href.lower()):
                if not href.startswith('http'):
                    href = 'https://science.osti.gov' + href
                pdf_links.append(href)
        
        # Remove duplicates
        pdf_links = list(set(pdf_links))
        
        if pdf_links:
            print(f"Successfully scraped {len(pdf_links)} PDF links")
            return pdf_links
        else:
            print("No PDF links found via scraping, using backup links")
            return backup_links
            
    except Exception as e:
        print(f"Error fetching PDF links: {e}")
        print("Using backup PDF links")
        return backup_links

def parse_pdf_questions(pdf_url):
    """Download and parse questions from a PDF"""
    questions = []
    try:
        print(f"Downloading PDF: {pdf_url}")
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
        response = requests.get(pdf_url, timeout=15, headers=headers)
        pdf_file = io.BytesIO(response.content)
        pdf_reader = PyPDF2.PdfReader(pdf_file)
        
        full_text = ""
        for page in pdf_reader.pages:
            full_text += page.extract_text()
        
        # Clean up text
        full_text = full_text.replace('\n', ' ')
        full_text = re.sub(r'\s+', ' ', full_text)
        
        # Split by question markers to avoid overlap
        all_questions = []
        
        # Pattern to find TOSS-UP questions with answers
        # Capture everything between TOSS-UP and ANSWER, then ANSWER and next question
        tossup_pattern = r'TOSS[-\s]?UP\s+\d+[^A]*?([^B]*?)ANSWER:\s*([^B]*?)(?=(?:BONUS)\s+\d+|TOSS[-\s]?UP\s+\d+|$)'
        tossup_matches = re.finditer(tossup_pattern, full_text, re.IGNORECASE | re.DOTALL)
        
        for match in tossup_matches:
            question_text = match.group(1).strip()
            answer_text = match.group(2).strip()
            
            # Clean up
            question_text = re.sub(r'^[:\s\-]+', '', question_text)
            answer_text = re.sub(r'^[:\s\-]+', '', answer_text)
            
            # Take only first sentence/line of answer (before period, newline, or question number)
            answer_parts = re.split(r'(?:\.\s+[A-Z]|\d+\)|\n)', answer_text, maxsplit=1)
            if answer_parts:
                answer_text = answer_parts[0].strip()
            
            # Remove "ANSWER:" if it appears in question text
            question_text = re.sub(r'ANSWER:.*$', '', question_text, flags=re.IGNORECASE).strip()
            
            # Make sure we didn't capture a BONUS or TOSS-UP in the question
            if 'BONUS' in question_text.upper() or 'TOSS' in question_text.upper():
                continue
            
            # Skip if question or answer is too short
            if len(question_text) < 30 or len(answer_text) < 1:
                continue
            
            # Check if it's multiple choice
            choices = extract_multiple_choice(question_text)
            is_multiple_choice = bool(choices)
            
            if len(question_text) < 1000:
                all_questions.append({
                    'question': question_text[:600],
                    'answer': answer_text[:200],
                    'type': 'toss-up',
                    'multiple_choice': is_multiple_choice,
                    'choices': choices if choices else []
                })
        
        # Pattern to find BONUS questions with answers
        bonus_pattern = r'BONUS\s+\d+[^A]*?(.*?)ANSWER:\s*(.*?)(?=(?:TOSS[-\s]?UP)\s+\d+|BONUS\s+\d+|$)'
        bonus_matches = re.finditer(bonus_pattern, full_text, re.IGNORECASE | re.DOTALL)
        
        for match in bonus_matches:
            question_text = match.group(1).strip()
            answer_text = match.group(2).strip()
            
            # Clean up
            question_text = re.sub(r'^[:\s\-]+', '', question_text)
            answer_text = re.sub(r'^[:\s\-]+', '', answer_text)
            
            # Take only first sentence/line of answer
            answer_parts = re.split(r'(?:\.\s+[A-Z]|\d+\)|\n)', answer_text, maxsplit=1)
            if answer_parts:
                answer_text = answer_parts[0].strip()
            
            # Remove "ANSWER:" if it appears in question text
            question_text = re.sub(r'ANSWER:.*$', '', question_text, flags=re.IGNORECASE).strip()
            
            # Make sure we didn't capture a TOSS-UP or BONUS in the question
            if 'TOSS' in question_text.upper() or 'BONUS' in question_text.upper():
                continue
            
            # Skip if question or answer is too short
            if len(question_text) < 30 or len(answer_text) < 1:
                continue
            
            # Check if it's multiple choice
            choices = extract_multiple_choice(question_text)
            is_multiple_choice = bool(choices)
            
            if len(question_text) < 1000:
                all_questions.append({
                    'question': question_text[:600],
                    'answer': answer_text[:200],
                    'type': 'bonus',
                    'multiple_choice': is_multiple_choice,
                    'choices': choices if choices else []
                })
        
        questions = all_questions
        
        # Count question types for debugging
        tossup_count = sum(1 for q in questions if q['type'] == 'toss-up')
        bonus_count = sum(1 for q in questions if q['type'] == 'bonus')
        print(f"Extracted {len(questions)} questions from PDF ({tossup_count} toss-ups, {bonus_count} bonuses)")
        
    except Exception as e:
        print(f"Error parsing PDF {pdf_url}: {e}")
    
    return questions

def extract_multiple_choice(question_text):
    """Extract multiple choice options from question text"""
    # Look for patterns like W) X) Y) Z) or A) B) C) D)
    pattern = r'([WXYZABCD])\s*\)\s*([^WXYZABCD\)]{2,60})(?=[WXYZABCD]\)|$)'
    matches = re.findall(pattern, question_text, re.IGNORECASE)
    
    if len(matches) >= 3:  # At least 3 choices
        choices = {}
        for letter, text in matches:
            choices[letter.upper()] = text.strip()
        return choices
    return None

@app.route('/api/load-questions', methods=['GET'])
def load_questions():
    """Load questions from PDFs"""
    global questions_cache
    
    if questions_cache:
        return jsonify({'success': True, 'count': len(questions_cache), 'cached': True})
    
    print("Fetching PDF links...")
    pdf_links = extract_pdf_links()
    
    if not pdf_links:
        return jsonify({'success': False, 'error': 'Could not fetch PDF links'})
    
    print(f"Found {len(pdf_links)} PDF links")
    
    # Sample a few PDFs to get questions (to avoid long loading times)
    sample_pdfs = random.sample(pdf_links, min(8, len(pdf_links)))
    
    print(f"Parsing {len(sample_pdfs)} PDFs...")
    for i, pdf_url in enumerate(sample_pdfs, 1):
        print(f"Processing PDF {i}/{len(sample_pdfs)}")
        questions = parse_pdf_questions(pdf_url)
        questions_cache.extend(questions)
    
    print(f"Total questions loaded: {len(questions_cache)}")
    
    if questions_cache:
        return jsonify({'success': True, 'count': len(questions_cache), 'cached': False})
    else:
        return jsonify({'success': False, 'error': 'No questions could be parsed from PDFs'})

@app.route('/api/get-question', methods=['GET'])
def get_question():
    """Get a random question"""
    if not questions_cache:
        return jsonify({'success': False, 'error': 'No questions loaded'})
    
    # Check if we should give a bonus (if last_question_type was set)
    question_type = request.args.get('type', None)
    
    if question_type == 'bonus':
        # Get a bonus question
        bonus_questions = [q for q in questions_cache if q['type'] == 'bonus']
        if bonus_questions:
            question = random.choice(bonus_questions)
        else:
            # Fallback to any question
            question = random.choice(questions_cache)
    else:
        # Get a toss-up question
        tossup_questions = [q for q in questions_cache if q['type'] == 'toss-up']
        if tossup_questions:
            question = random.choice(tossup_questions)
        else:
            # Fallback to any question
            question = random.choice(questions_cache)
    
    return jsonify({
        'success': True,
        'question': question['question'],
        'answer': question['answer'],
        'type': question['type'],
        'multiple_choice': question.get('multiple_choice', False),
        'choices': question.get('choices', {})
    })

@app.route('/api/check-answer', methods=['POST'])
def check_answer():
    """Check if the answer is correct"""
    data = request.json
    user_answer = data.get('userAnswer', '').strip().lower()
    correct_answer = data.get('correctAnswer', '').strip().lower()
    
    if not user_answer:
        return jsonify({'correct': False})
    
    # Normalize answers - remove punctuation and extra spaces
    import string
    user_clean = re.sub(r'[^\w\s]', '', user_answer).lower()
    correct_clean = re.sub(r'[^\w\s]', '', correct_answer).lower()
    
    # Remove common words
    common_words = {'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'is', 'are', 'be'}
    user_words = set(user_clean.split()) - common_words
    correct_words = set(correct_clean.split()) - common_words
    
    # Exact match (case insensitive)
    if user_clean == correct_clean:
        return jsonify({'correct': True})
    
    # For single letter answers (multiple choice)
    if len(user_answer) == 1 and len(correct_answer) == 1:
        return jsonify({'correct': user_answer.upper() == correct_answer.upper()})
    
    # Check if correct answer starts with user answer (for abbreviated answers)
    if correct_clean.startswith(user_clean) and len(user_clean) > 2:
        return jsonify({'correct': True})
    
    # Word overlap matching - if most key words match
    if user_words and correct_words:
        overlap = len(user_words & correct_words)
        total = min(len(user_words), len(correct_words))
        
        # If 60% or more of the words match, consider it correct
        if total > 0 and overlap / total >= 0.6:
            return jsonify({'correct': True})
    
    # Check if user answer is contained in correct answer
    if user_clean in correct_clean and len(user_clean) > 3:
        return jsonify({'correct': True})
    
    # Check if correct answer is contained in user answer
    if correct_clean in user_clean and len(correct_clean) > 3:
        return jsonify({'correct': True})
    
    return jsonify({'correct': False})

if __name__ == '__main__':
    app.run(debug=True, port=5000)
