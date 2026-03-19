import InfoScreen from '@/components/ui/InfoScreen';

export default function AboutScreen() {
  return (
    <InfoScreen
      title="About MysticChat"
      subtitle="Where ancient wisdom meets modern clarity"
      icon="moon"
      accentColor="#7C3AED"
      sections={[
        {
          heading: 'Our Mission',
          body: 'MysticChat is a premier digital sanctuary connecting seekers of spiritual wisdom with our gifted legacy advisor. Founded on the belief that everyone deserves access to genuine psychic guidance, MysticChat bridges ancient mystical traditions with modern technology to create a safe, confidential, and deeply personal experience for every client who walks through our virtual doors.',
        },
        {
          heading: 'Our Services',
          body: 'We offer a curated selection of spiritual services designed to bring clarity, healing, and direction to your life. Whether you seek answers through a personalized Psychic Reading, the ancient symbolism of Tarot, the direct energetic confirmation of our legendary Broom Turning divination, the intimacy of a live Love Chat session, or the rare gift of Telepathy Mind Reading — every service is performed with full spiritual attention dedicated exclusively to your question and energy.',
        },
        {
          heading: 'Our Advisor',
          body: 'At the heart of MysticChat is our legacy advisor — a gifted intuitive with deep roots in psychic reading, tarot interpretation, telepathy, and traditional African divination practices. Each reading is a sacred ritual performed with honest intention, spiritual discipline, and genuine care. Our advisor commits fully to every question submitted, treating each client\'s situation with the seriousness and respect it deserves.',
        },
        {
          heading: 'Our Promise',
          body: 'We prioritize your privacy, security, and comfort above all else. All sessions are completely confidential, all payments are processed through industry-leading encryption, and our platform is built to feel as welcoming and judgment-free as a private consultation. Whether you face challenges in love, career, family, or spiritual alignment, MysticChat illuminates your path. Welcome — your journey toward deeper truth begins here.',
        },
      ]}
    />
  );
}
