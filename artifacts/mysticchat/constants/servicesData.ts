import { ImageSourcePropType } from 'react-native';

export interface ServiceLocalData {
  slug: string;
  thumbnail: ImageSourcePropType;
  hero: ImageSourcePropType;
  cardGradient: [string, string];
  shortPreview: string;
  fullDescription: string;
}

const SERVICES_LOCAL: ServiceLocalData[] = [
  {
    slug: 'psychic-reading',
    thumbnail: require('@/assets/services/psychic.png'),
    hero: require('@/assets/services/psychic.png'),
    cardGradient: ['#1A0A3A', '#2D1260'],
    shortPreview: "Peer beyond the veil with our gifted psychic advisor. Gain clarity on love, career, and your biggest questions...",
    fullDescription: "Psychic Reading connects you with our gifted advisor who channels deep intuitive energy to illuminate your path forward. You submit your question along with your name and date of birth, and the advisor tunes into your personal energy field to deliver a thorough written response. This reading covers love, relationships, career, finances, family conflict, life decisions, and spiritual growth. Our advisor reads the energy surrounding your situation — not just the surface circumstances — to reveal hidden influences, blockages, and upcoming shifts that could change everything. You will receive honest, compassionate insight with no vague language or filler. Every reading is crafted specifically for you based on your unique question and energy. Clients consistently report feeling seen, understood, and equipped with the clarity they need to move forward with confidence. Submit your question today and receive your reading within the selected timeframe.",
  },
  {
    slug: 'tarot-reading',
    thumbnail: require('@/assets/services/tarot.png'),
    hero: require('@/assets/services/tarot.png'),
    cardGradient: ['#1A0A3A', '#3D1580'],
    shortPreview: 'Unlock the wisdom of the ancient tarot cards. Each card drawn reveals a layer of truth about your situation...',
    fullDescription: 'Tarot Reading uses the ancient language of the cards to deliver honest, layered insight into your situation. You submit your question and the advisor performs a dedicated spread using our sacred tarot deck, interpreting each card drawn and how it relates directly to what you are facing. The Major and Minor Arcana reveal the hidden forces at work in your life — past influences still affecting you, present energies shaping your reality, and future possibilities depending on the path you choose. This is not a general reading; every card pulled connects back to your specific question with precision and depth. Whether your concern is love, a relationship decision, career direction, or a personal crossroads, the cards will cut through confusion and offer clear, actionable spiritual guidance. Readings are delivered in full written detail so you can revisit the insight anytime.',
  },
  {
    slug: 'telepathy-mind-reading',
    thumbnail: require('@/assets/services/telepathy.png'),
    hero: require('@/assets/services/telepathy.png'),
    cardGradient: ['#1A0A3A', '#2A1070'],
    shortPreview: 'Experience the extraordinary gift of telepathic connection. Our advisor tunes in to unspoken thoughts and feelings...',
    fullDescription: 'Telepathy Mind Reading gives you direct access to what someone else is truly thinking, feeling, and intending — without them knowing. You provide the name of the person and your specific question, and our advisor uses trained psychic telepathy to connect with that individual\'s energy field and read what is being held beneath the surface. This service is used most often for relationship questions: does this person love me, are they being faithful, do they miss me, are they thinking of reaching out? It is also used to read the intentions of business partners, family members, or anyone whose true motives are unclear. The advisor delivers a detailed written account of what was picked up during the telepathic connection, including specific thoughts, feelings, and any emotional blocks detected. No guesswork — this is energetic intelligence delivered with precision and care.',
  },
  {
    slug: 'live-chat',
    thumbnail: require('@/assets/services/live-chat.png'),
    hero: require('@/assets/services/live-chat.png'),
    cardGradient: ['#1A0A3A', '#2D1260'],
    shortPreview: 'Connect with our mystic advisor in real-time through live text chat. Ask anything, get instant spiritual guidance...',
    fullDescription: 'Live Chat gives you direct, real-time access to our mystic advisor through private text messaging — no waiting, no delays. You select your session duration, complete payment, and enter the chat where the advisor is ready to engage with you immediately. Unlike written readings, Live Chat is fully interactive. You can ask your main question, receive guidance, then follow up, go deeper, or shift to a new topic as the conversation flows. The advisor draws on psychic intuition, empathic reading, and spiritual discernment to respond in real time, adapting to wherever the session leads. This format is ideal for people who want a conversation rather than a report — those who need to think out loud, ask follow-up questions, and feel heard in the moment. Sessions run for the duration you select, with no interruptions. Book your time slot and connect now.',
  },
  {
    slug: 'broom-turning-reading',
    thumbnail: require('@/assets/services/broom.png'),
    hero: require('@/assets/services/broom.png'),
    cardGradient: ['#1A0A3A', '#351070'],
    shortPreview: 'An ancient African divination practice for clear yes/no answers and direct energetic confirmation via sacred broom...',
    fullDescription: 'Broom turning is an ancient African divination practice used for clear yes/no answers and direct energetic confirmation. In this service, you submit your question and the names involved (if relevant). The advisor performs a recorded broom turning session on camera, calling your question aloud and reading the broom\'s movement: a turn to the right indicates "yes," and a turn to the left indicates "no." This is used for relationship clarity (love, commitment, fidelity, intentions), decision making (job offers, exams, moves), and spiritual confirmation when you need a straight answer. It can also be used for locating missing items or narrowing down suspected theft — when multiple names are provided the broom will turn toward the name carrying the matching energy. You will receive a private video showing the full process and the final result, plus a short written summary explaining the outcome clearly. Submit one main question per order for best accuracy.',
  },
];

export function getServiceLocalData(slug: string): ServiceLocalData | undefined {
  const normalized = (slug ?? '').toLowerCase().replace(/\s+/g, '-');
  return SERVICES_LOCAL.find(
    (s) => s.slug === normalized || normalized.includes(s.slug) || s.slug.includes(normalized)
  );
}

export default SERVICES_LOCAL;
