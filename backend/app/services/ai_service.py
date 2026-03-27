"""
AI Service for generating insights using Groq (OpenAI-compatible)
"""
from typing import List, Dict, Any, AsyncGenerator
import numpy as np
import os
from openai import AsyncOpenAI
from app.core.config import settings

# Initialize Groq Client
# It uses the OpenAI library but points to Groq's servers
client = AsyncOpenAI(
    api_key=os.getenv("GROQ_API_KEY"),
    base_url="https://api.groq.com/openai/v1"
)

class AIService:
    def __init__(self):
        # Llama 3.3 70B is smart, fast, and has a huge free quota
        self.model = "llama-3.3-70b-versatile"
    
    async def generate_chart_insights(
        self,
        chart_type: str,
        data: List[Dict[str, Any]],
        context: str = None
    ) -> Dict[str, Any]:
        statistics = self._calculate_statistics(data, chart_type)
        
        try:
            prompt = self._build_insight_prompt(chart_type, data, statistics, context)
            
            response = await client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": "You are an expert data analyst. Provide clear, actionable insights."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.1 # Keep it deterministic for JSON-like parsing
            )
            
            ai_response = response.choices[0].message.content
            return self._parse_ai_insights(ai_response, statistics, chart_type)
        
        except Exception as e:
            print(f"Groq insight generation failed: {e}")
            return self._generate_mock_insights(chart_type, statistics)

    def _calculate_statistics(self, data: List[Dict[str, Any]], chart_type: str) -> Dict[str, Any]:
        if not data: return {}
        stats = {"total_points": len(data), "chart_type": chart_type}
        try:
            for key in data[0].keys():
                try:
                    values = [float(d[key]) for d in data if key in d]
                    if values:
                        stats[f"{key}_mean"] = float(round(np.mean(values), 2))
                        stats[f"{key}_max"] = float(round(np.max(values), 2))
                        stats[f"{key}_min"] = float(round(np.min(values), 2))
                except (ValueError, TypeError): continue
        except Exception: pass
        return stats

    def _build_insight_prompt(self, chart_type: str, data: List[Dict[str, Any]], statistics: Dict[str, Any], context: str = None) -> str:
        return f"""Analyze this {chart_type} chart.
Data: {data[:10]}
Stats: {statistics}
{f'Context: {context}' if context else ''}

You MUST respond in exactly the following format with no extra text:

Format:
INSIGHTS:
- [Write a punchy, data-driven insight highlighting a top performer or major trend]
- [Write a punchy insight about market share or percentages]
- [Write a punchy insight about the highest/lowest values]
- [Write a punchy insight about overall growth or momentum]

SUMMARY:
[Write exactly ONE professional paragraph summarizing the overall performance, trends, and business momentum. Do not use bullet points here, write it like a corporate executive summary.]"""

    def _parse_ai_insights(self, ai_response: str, statistics: Dict[str, Any], chart_type: str) -> Dict[str, Any]:
        try:
            if "SUMMARY:" in ai_response:
                parts = ai_response.split("SUMMARY:")
                insights_text = parts[0].replace("INSIGHTS:", "").strip()
                summary_text = parts[1].strip()
            else:
                insights_text = ai_response
                summary_text = "Analysis complete."

            insight_lines = [line.strip().lstrip('*-• ') for line in insights_text.split("\n") if line.strip()]
            return {
                "insights": insight_lines[:4], 
                "key_findings": statistics,
                "recommendations": [summary_text], 
                "statistics": statistics
            }
        except Exception:
            return self._generate_mock_insights(chart_type, statistics)

    def _generate_mock_insights(self, chart_type: str, statistics: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "insights": [f"Trends for {chart_type} analyzed.", "Patterns identified in distribution."],
            "key_findings": statistics,
            "recommendations": ["Review data for anomalies."],
            "statistics": statistics
        }