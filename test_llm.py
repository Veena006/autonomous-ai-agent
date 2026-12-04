from llm.factory import get_llm

llm = get_llm()

response = llm.generate(
    "Explain what an autonomous AI agent is in two simple sentences."
)

print("\n========== GEMINI RESPONSE ==========")
print(response)