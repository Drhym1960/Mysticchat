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
    fullDescription: "Peer beyond the veil with our gifted psychic advisor who channels deep intuitive energy to illuminate your path. Whether you are navigating a crossroads in love, career, family, or personal growth, this reading brings powerful clarity straight to you. Our advisor connects with your unique spiritual energy and delivers honest, compassionate insights drawn from years of practice. You will receive a thorough written reading that addresses your specific question and reveals hidden influences shaping your situation. No detail is too small - every answer is crafted with care, precision, and spiritual integrity. Past, present, and future threads are woven together to give you a complete picture. Clients frequently describe feeling lighter, more confident, and deeply understood after their session. Begin your journey toward clarity today and discover what the universe is already whispering just for you.",
  },
  {
    slug: 'tarot-reading',
    thumbnail: require('@/assets/services/tarot.png'),
    hero: require('@/assets/services/tarot.png'),
    cardGradient: ['#1A0A3A', '#3D1580'],
    shortPreview: 'Unlock the wisdom of the ancient tarot cards. Each card drawn reveals a layer of truth about your situation...',
    fullDescription: 'Unlock the timeless wisdom of the ancient tarot with a deeply personal reading crafted just for you. Each card drawn from our sacred deck reveals a hidden layer of truth about your situation, relationships, and the unseen forces at work in your life. Our experienced tarot advisor interprets the rich symbolism of the Major and Minor Arcana to give you nuanced, accurate guidance that goes far beyond a surface-level card pull. Your question anchors the reading, and every card placed in the spread speaks directly to it. Expect meaningful insights about what is holding you back, what energies are in your favour, and what actions align with your highest good. Tarot does not predict a fixed fate - it reveals possibilities and empowers you to choose wisely. Let the cards speak to your soul and guide you forward with confidence and spiritual clarity today.',
  },
  {
    slug: 'telepathy-mind-reading',
    thumbnail: require('@/assets/services/telepathy.png'),
    hero: require('@/assets/services/telepathy.png'),
    cardGradient: ['#1A0A3A', '#2A1070'],
    shortPreview: 'Experience the extraordinary gift of telepathic connection. Our advisor tunes in to unspoken thoughts and feelings...',
    fullDescription: 'Experience the extraordinary gift of telepathic connection in a reading unlike any other. Our advisor possesses a rare and refined ability to tune into the unspoken thoughts, emotions, and intentions of the people closest to you. Are you wondering what someone truly feels about you? Curious about hidden motives or unexpressed emotions? Telepathy Mind Reading cuts through the noise and taps directly into the energetic field surrounding a person of your choosing. You do not need to share every detail - simply provide a name and your question, and our advisor will go to work connecting on a deeper plane. The insights delivered are candid, specific, and often astonishingly accurate. Many clients are stunned by the level of detail revealed about their person. This service is ideal for relationship questions, reunions, and situations where words have fallen short. Connect on a whole new level today.',
  },
  {
    slug: 'live-chat',
    thumbnail: require('@/assets/services/live-chat.png'),
    hero: require('@/assets/services/live-chat.png'),
    cardGradient: ['#1A0A3A', '#2D1260'],
    shortPreview: 'Connect with our mystic advisor in real-time through live text chat. Ask anything, get instant spiritual guidance...',
    fullDescription: 'Connect with our mystic advisor in real time through an intimate live text chat session that puts immediate spiritual guidance right in your hands. Unlike written readings with delivery times, Live Chat is instant - you type your question and receive a flowing, dynamic conversation that adapts to your needs as the session unfolds. Ask follow-up questions, explore different angles, and dig deeper into the answers that matter most to you. Our advisor draws on psychic intuition, tarot imagery, and empathic attunement to deliver guidance that feels personal, present, and deeply relevant. Sessions are available in multiple time blocks so you can choose the duration that suits your needs and budget. This is the most interactive and immersive way to experience a reading. Whether you have one burning question or a full life situation to explore, Live Chat creates a sacred space for real conversation and real transformation. Book your session now.',
  },
  {
    slug: 'broom-turning-reading',
    thumbnail: require('@/assets/services/broom.png'),
    hero: require('@/assets/services/broom.png'),
    cardGradient: ['#1A0A3A', '#351070'],
    shortPreview: 'An ancient African divination ritual using the sacred broom. Reveal hidden energies and spiritual blockages...',
    fullDescription: 'Rooted in powerful African spiritual traditions, the Broom Turning Reading is a sacred divination ritual that sweeps away confusion and reveals the hidden energies surrounding your life. The broom is not merely a tool - it is a spiritual instrument used for generations to detect blockages, negative attachments, and stagnant energy that may be holding you back without your awareness. Our advisor performs this ritual with deep reverence, interpreting the movements and patterns to uncover what is buried beneath the surface of your situation. Whether you are dealing with repeated bad luck, unexplained emotional heaviness, or feeling spiritually stuck, this reading identifies the root cause and suggests steps toward energetic cleansing and renewal. It is a grounding, culturally rich experience that connects you to ancient wisdom. Many clients report feeling a palpable energetic shift after receiving their Broom Turning Reading results. Discover what needs to be swept away.',
  },
];

export function getServiceLocalData(slug: string): ServiceLocalData | undefined {
  const normalized = (slug ?? '').toLowerCase().replace(/\s+/g, '-');
  return SERVICES_LOCAL.find(
    (s) => s.slug === normalized || normalized.includes(s.slug) || s.slug.includes(normalized)
  );
}

export default SERVICES_LOCAL;
