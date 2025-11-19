"""
One-time script to scrape Science Bowl questions and save to JSON
Run this once: python scrape_questions.py
"""
from flask import Flask, jsonify, request
from flask_cors import CORS
import requests
from bs4 import BeautifulSoup
import PyPDF2
import io
import random
import re
import json

def extract_pdf_links():
    """Extract PDF links from the Science Bowl website"""
    url = "https://science.osti.gov/wdts/nsb/Regional-Competitions/Resources/MS-Sample-Questions"
    
    # Hardcoded backup links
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
        
        all_questions = []
        
        # Pattern to find TOSS-UP questions
        tossup_pattern = r'TOSS[-\s]?UP\s+\d+[^A]*?([^B]*?)ANSWER:\s*([^B]*?)(?=(?:BONUS)\s+\d+|TOSS[-\s]?UP\s+\d+|$)'
        tossup_matches = re.finditer(tossup_pattern, full_text, re.IGNORECASE | re.DOTALL)
        
        for match in tossup_matches:
            question_text = match.group(1).strip()
            answer_text = match.group(2).strip()
            
            question_text = re.sub(r'^[:\s\-]+', '', question_text)
            answer_text = re.sub(r'^[:\s\-]+', '', answer_text)
            
            answer_parts = re.split(r'(?:\.\s+[A-Z]|\d+\)|\n)', answer_text, maxsplit=1)
            if answer_parts:
                answer_text = answer_parts[0].strip()
            
            question_text = re.sub(r'ANSWER:.*$', '', question_text, flags=re.IGNORECASE).strip()
            
            if 'BONUS' in question_text.upper() or 'TOSS' in question_text.upper():
                continue
            
            if len(question_text) < 30 or len(answer_text) < 1:
                continue
            
            choices = extract_multiple_choice(question_text)
            is_multiple_choice = bool(choices)
            
            if len(question_text) < 1000:
                all_questions.append({
                    'question': question_text[:600],
                    'answer': answer_text[:200],
                    'type': 'toss-up',
                    'multiple_choice': is_multiple_choice,
                    'choices': choices if choices else {}
                })
        
        # Pattern to find BONUS questions
        bonus_pattern = r'BONUS\s+\d+[^A]*?(.*?)ANSWER:\s*(.*?)(?=(?:TOSS[-\s]?UP)\s+\d+|BONUS\s+\d+|$)'
        bonus_matches = re.finditer(bonus_pattern, full_text, re.IGNORECASE | re.DOTALL)
        
        for match in bonus_matches:
            question_text = match.group(1).strip()
            answer_text = match.group(2).strip()
            
            question_text = re.sub(r'^[:\s\-]+', '', question_text)
            answer_text = re.sub(r'^[:\s\-]+', '', answer_text)
            
            answer_parts = re.split(r'(?:\.\s+[A-Z]|\d+\)|\n)', answer_text, maxsplit=1)
            if answer_parts:
                answer_text = answer_parts[0].strip()
            
            question_text = re.sub(r'ANSWER:.*$', '', question_text, flags=re.IGNORECASE).strip()
            
            if 'TOSS' in question_text.upper() or 'BONUS' in question_text.upper():
                continue
            
            if len(question_text) < 30 or len(answer_text) < 1:
                continue
            
            choices = extract_multiple_choice(question_text)
            is_multiple_choice = bool(choices)
            
            if len(question_text) < 1000:
                all_questions.append({
                    'question': question_text[:600],
                    'answer': answer_text[:200],
                    'type': 'bonus',
                    'multiple_choice': is_multiple_choice,
                    'choices': choices if choices else {}
                })
        
        questions = all_questions
        
        tossup_count = sum(1 for q in questions if q['type'] == 'toss-up')
        bonus_count = sum(1 for q in questions if q['type'] == 'bonus')
        print(f"Extracted {len(questions)} questions ({tossup_count} toss-ups, {bonus_count} bonuses)")
        
    except Exception as e:
        print(f"Error parsing PDF {pdf_url}: {e}")
    
    return questions

def extract_multiple_choice(question_text):
    """Extract multiple choice options from question text"""
    pattern = r'([WXYZABCD])\s*\)\s*([^WXYZABCD\)]{2,60})(?=[WXYZABCD]\)|$)'
    matches = re.findall(pattern, question_text, re.IGNORECASE)
    
    if len(matches) >= 3:
        choices = {}
        for letter, text in matches:
            choices[letter.upper()] = text.strip()
        return choices
    return None

def main():
    print("Starting Science Bowl question scraping...")
    print("=" * 60)
    
    pdf_links = extract_pdf_links()
    
    if not pdf_links:
        print("ERROR: Could not fetch PDF links")
        return
    
    print(f"\nFound {len(pdf_links)} PDF links")
    
    # Sample PDFs to scrape (scrape more for more questions)
    num_pdfs_to_scrape = min(15, len(pdf_links))
    sample_pdfs = random.sample(pdf_links, num_pdfs_to_scrape)
    
    print(f"Scraping {num_pdfs_to_scrape} PDFs...\n")
    
    all_questions = []
    for i, pdf_url in enumerate(sample_pdfs, 1):
        print(f"[{i}/{num_pdfs_to_scrape}] Processing...")
        questions = parse_pdf_questions(pdf_url)
        all_questions.extend(questions)
    
    print("\n" + "=" * 60)
    print(f"TOTAL QUESTIONS SCRAPED: {len(all_questions)}")
    
    tossup_count = sum(1 for q in all_questions if q['type'] == 'toss-up')
    bonus_count = sum(1 for q in all_questions if q['type'] == 'bonus')
    print(f"  - Toss-ups: {tossup_count}")
    print(f"  - Bonuses: {bonus_count}")
    
    # Save to JSON file
    output_file = 'questions.json'
    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(all_questions, f, indent=2, ensure_ascii=False)
    
    print(f"\n✅ Questions saved to {output_file}")
    print(f"You can now delete main.py and use the static site!")

if __name__ == '__main__':
    main()
