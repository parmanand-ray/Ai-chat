// DEV-ONLY mock mode: jab AI_MOCK=true ho, asli Gemini ki jagah ye nakli
// markdown jawab tukdon me (stream) bheja jata hai. Isse bina API key ke
// UI ka streaming, markdown, code-copy, stop wagairah test ho jata hai.

function buildMockReply(lastUserMessage) {
  const preview = lastUserMessage.slice(0, 80).replace(/[`*_#>]/g, "");
  return `## Mock reply 🤖

Ye ek **demo jawab** hai (mock mode on hai, asli AI call nahi hui). Aapne poocha:

> ${preview}

Kuch quick points:

1. Streaming — text tukdon me aa raha hai
2. Markdown — *italic*, **bold**, \`inline code\` aur tables
3. Code blocks — syntax highlighting + copy button

\`\`\`javascript
// Do numbers ka sum nikalne wala function
function add(a, b) {
  return a + b;
}

console.log(add(2, 3)); // 5
\`\`\`

| Feature | Status |
| --- | --- |
| Streaming | ✅ |
| Markdown | ✅ |

Asli jawab ke liye \`GEMINI_API_KEY\` set karein aur \`AI_MOCK\` hata dein.`;
}

// Async generator — Gemini stream jaisa hi shape deta hai ({ text })
export async function* mockStream(lastUserMessage, signal) {
  const reply = buildMockReply(lastUserMessage);
  // Chhote chhote tukde (2-3 words) banao taaki typing jaisa feel aaye
  const pieces = reply.match(/\S+\s*|\s+/g) || [reply];
  for (let i = 0; i < pieces.length; i += 3) {
    if (signal?.aborted) return;
    await new Promise((resolve) => setTimeout(resolve, 45));
    yield { text: pieces.slice(i, i + 3).join("") };
  }
}
