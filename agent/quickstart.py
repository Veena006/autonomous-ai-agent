import os
from pathlib import Path

from dotenv import load_dotenv
from openai import OpenAI

# Locate the project root
project_root = Path(__file__).resolve().parent.parent

# Load the .env file
load_dotenv(project_root / ".env")

# Read the API key
api_key = os.getenv("OPENAI_API_KEY")

if not api_key:
    raise ValueError(
        "API key not found. Please check your project's .env file."
    )

# Create the OpenAI client
client = OpenAI(api_key=api_key)

# Send a request
response = client.responses.create(
    model="gpt-6-astra",
    input="Write a one-sentence bedtime story about a unicorn.",
)

print(response.output_text)