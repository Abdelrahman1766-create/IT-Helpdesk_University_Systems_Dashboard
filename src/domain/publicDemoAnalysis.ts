import type { AiAnalysisResponse } from './aiAnalysis'
import type { SupportedLocale } from '../types/locale'

const messages: Record<SupportedLocale, { summary: string; solution: string; response: string; explanation: string }> = {
  en: { summary: 'Simulated review of this demo ticket.', solution: 'Check the reported symptoms and follow the relevant support procedure after human review.', response: 'Thank you for your request. Our support team will review the details and follow up.', explanation: 'This is a fictional example, not a model inference or a verified solution.' },
  ar: { summary: 'مراجعة محاكاة لهذه التذكرة التجريبية.', solution: 'تحقق من الأعراض المذكورة واتبع إجراء الدعم المناسب بعد مراجعة بشرية.', response: 'شكرًا على طلبك. سيراجع فريق الدعم التفاصيل ويتابع معك.', explanation: 'هذا مثال توضيحي، وليس استنتاجًا من نموذج أو حلاً تم التحقق منه.' },
  ru: { summary: 'Имитация анализа демонстрационной заявки.', solution: 'Проверьте описанные симптомы и выберите подходящую инструкцию после проверки специалистом.', response: 'Спасибо за обращение. Служба поддержки изучит подробности и свяжется с вами.', explanation: 'Это учебный пример, а не вывод модели или проверенное решение.' },
  fr: { summary: 'Analyse simulée de cette demande de démonstration.', solution: 'Vérifiez les symptômes signalés et suivez la procédure adaptée après validation humaine.', response: 'Merci pour votre demande. Notre équipe examinera les détails et vous répondra.', explanation: 'Cet exemple est fictif : il ne provient pas d’une inférence ni d’une solution vérifiée.' },
}

export const publicDemoAnalysis = (locale: SupportedLocale): AiAnalysisResponse => {
  const message = messages[locale]
  return { kind: 'helpdesk-ai-ticket-analysis', schemaVersion: 1, mode: 'demo', model: 'simulated', analysis: {
    summary: message.summary, suggestedSolution: message.solution, suggestedResponse: message.response,
    explanation: message.explanation, confidence: 0, humanReviewRequired: true,
  } }
}
