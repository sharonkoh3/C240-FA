# AI Workflow

## Purpose

This document explains how The Global Classroom chatbot receives questions and provides answers.

## User Flow

1. The student opens the website.
2. The student selects an overseas learning trip.
3. The student types a question.
4. The website sends the question to the n8n workflow.
5. The workflow adds the selected trip information.
6. Gemini processes the question using the system prompt.
7. Gemini generates an answer.
8. The answer is returned to the website.
9. The student reads the response.

## System Components

- Website: Provides the chatbot interface.
- n8n: Connects the website, trip information, and Gemini.
- Gemini: Generates the chatbot response.
- Project data: Contains approved trip information.
- Lecturer or trip coordinator: Handles emergencies and uncertain questions.

## Basic Flow

Student question  
→ Website  
→ n8n workflow  
→ System prompt and trip information  
→ Gemini  
→ AI response  
→ Website

## Fallback Behaviour

If the answer is not found in the approved information, the chatbot should say:

"I do not have that information. Please contact your trip coordinator."

For emergencies, the chatbot should provide the official emergency contact or advise the student to contact the lecturer immediately.

## Future Improvements

- Add more destinations.
- Add trip comparison.
- Add multilingual support.
- Add lecturer content management.
- Add feedback buttons for chatbot answers.
