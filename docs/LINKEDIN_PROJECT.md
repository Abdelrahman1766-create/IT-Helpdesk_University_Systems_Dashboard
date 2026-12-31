# LinkedIn project description

**Project title:** IT Helpdesk Dashboard | Local-First AI and Automation Portfolio Project

I built a multilingual IT Helpdesk Dashboard with React, TypeScript and a separate Node.js AI service. The browser app manages tickets in isolated working and demo datasets, with English, Arabic RTL, Russian and French interfaces.

The optional local AI workflow uses structured, validated Ollama recommendations, a lightweight lexical knowledge base and an n8n webhook for new working tickets. Recommendations remain drafts: an operator must review and explicitly approve any ticket change. The workflow also separates simulated results from real inference, prevents duplicate submissions and supports failure recovery.

In a manually triggered GitHub Actions verification using fictional data, all 72 browser tests passed with simulated AI responses, and the real Ollama Qwen3 1.7B and n8n integration jobs completed successfully. The local unit suite passed 208 tests. Real inference produced eight valid structured responses and 75% category accuracy, but no correct assigned priorities in six cases that required one; source-grounded answer quality remains unverified. The public Vercel site is frontend-only and does not host the AI service or n8n. I document these limits rather than presenting the prototype as a production AI system.

**Technologies:** React, TypeScript, Vite, Node.js, Ollama, n8n, Vitest, Playwright, GitHub Actions, LocalStorage.
