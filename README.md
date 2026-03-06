<p align="center">
  <img src="assets/icon.png" alt="Briefed Logo" width="120" height="120">
</p>

<h1 align="center">Briefed</h1>

<p align="center">
  <strong>Turn verbal chaos into structured tasks — instantly.</strong>
</p>

<p align="center">
  <em>An AI-powered mobile app that captures your meeting notes, voice memos, and raw thoughts — then transforms them into an organized, prioritized task board in seconds.</em>
</p>

<p align="center">
  <a href="#-features">Features</a> •
  <a href="#-installation">Installation</a> •
  <a href="#-usage">Usage</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-api-providers">API Providers</a> •
  <a href="#-security">Security</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.0.0-blue.svg" alt="Version">
  <img src="https://img.shields.io/badge/expo-52.0.0-black.svg" alt="Expo SDK">
  <img src="https://img.shields.io/badge/react--native-0.73.6-blue.svg" alt="React Native">
  <img src="https://img.shields.io/badge/typescript-5.3.3-blue.svg" alt="TypeScript">
  <img src="https://img.shields.io/badge/license-MIT-green.svg" alt="License">
</p>

---

## 📖 The Problem

Every day, office workers lose track of tasks that were assigned verbally — in meetings, on calls, in hallway conversations, and quick chats with clients. By the time you're back at your desk, the context is gone, deadlines are fuzzy, and nothing is written down.

**Existing task managers require you to already know what to write. They don't help you capture the raw, messy, unstructured reality of how work is actually assigned.**

## ✨ The Solution

**Briefed** bridges that gap. Speak or paste your raw meeting notes, client instructions, or verbal commands — and Briefed instantly extracts, structures, and organizes every task into a clean, actionable board grouped by priority.

> **The core promise:** Zero friction between hearing a task and having it captured.

---

## 🚀 Features

### 🎙️ Multiple Input Modes

| Mode | Description |
|------|-------------|
| **Live Audio Recording** | Tap to record your meeting notes or voice memos directly. Visual waveform feedback with auto-silence detection. |
| **Audio File Upload** | Upload pre-recorded audio files (MP3, M4A, WAV, OGG, WEBM). Perfect for voice memos and meeting recordings. |
| **Text Input** | Paste or type raw meeting notes, chat messages, or emails directly. Keyboard shortcuts for power users. |

### 🤖 AI-Powered Task Extraction

Briefed uses advanced AI to intelligently extract structured tasks from your unstructured input:

- **Title** — Action-oriented, concise task names
- **Priority** — High / Medium / Low (inferred from urgency language)
- **Category** — Client / Dev / Meeting / Review / Urgent / General
- **Deadline** — Exact phrases or relative dates (EOD, Friday, Next week)
- **Assignee** — Person's name if mentioned, otherwise 'Me'
- **Confidence Score** — AI certainty level for each extraction

### 📋 Priority-Grouped Task Board

- **Three-column layout** — High / Medium / Low priority columns
- **Visual indicators** — Color-coded cards with category emojis
- **Quick actions** — Mark done, delete, or edit tasks with a tap
- **Responsive design** — Optimized for mobile with smooth animations

### 🔐 Enterprise-Grade Security

- **Biometric Lock** — Face ID / Touch ID / Fingerprint protection on app launch
- **Key Vault** — API keys stored in iOS Keychain / Android Keystore
- **Screen Capture Prevention** — Blocks screenshots on sensitive screens
- **PII Scrubbing** — Sentry error reporting with automatic sensitive data removal

### 📴 Offline-First Architecture

- **Work offline** — Capture audio and text without connectivity
- **Auto-sync** — Jobs queue automatically when back online
- **Persistent storage** — WatermelonDB for reliable local data

### 🔄 Multi-Provider Support

Don't be locked into a single AI provider. Briefed supports:

| Provider | Transcription | Extraction |
|----------|---------------|------------|
| **OpenAI** | Whisper API | GPT-4o |
| **Anthropic** | — | Claude 3.5 Sonnet |
| **Google** | — | Gemini 2.0 Flash |
| **Deepgram** | Nova-2 | — |
| **AssemblyAI** | Universal | — |

### 🔑 Key Rotation & Management

- **Multiple API keys** — Pool keys for rate limit resilience
- **Automatic rotation** — Switch keys when rate-limited
- **Health monitoring** — Track key status and usage
- **Priority ordering** — Use preferred keys first

---

## 📱 Screenshots

<p align="center">
  <em>Coming soon — App Store screenshots</em>
</p>

---

## 🛠️ Tech Stack

| Category | Technology |
|----------|------------|
| **Framework** | React Native + Expo SDK 52 |
| **Navigation** | Expo Router (File-based) |
| **Styling** | NativeWind (Tailwind CSS for React Native) |
| **Database** | WatermelonDB (Offline-first) |
| **State** | Zustand + TanStack Query |
| **Storage** | MMKV + Expo SecureStore |
| **Audio** | Expo AV |
| **Auth** | Expo Local Authentication |
| **Monitoring** | Sentry with PII scrubbing |
| **Language** | TypeScript 5.3 |

---

## 📦 Installation

### Prerequisites

- Node.js 18+
- npm or bun
- Expo CLI (`npm install -g expo-cli`)
- iOS Simulator (Mac) or Android Emulator
- Physical device for audio testing (recommended)

### Quick Start

```bash
# Clone the repository
git clone https://github.com/Rcidshacker/briefed.git
cd briefed

# Install dependencies
npm install
# or
bun install

# Start the development server
npx expo start
```

### Running on Device

```bash
# iOS
npx expo run:ios

# Android
npx expo run:android

# With specific device
npx expo run:ios --device
npx expo run:android --device
```

---

## ⚙️ Configuration

### First Launch Setup

1. **Welcome Screen** — Introduction to Briefed's capabilities
2. **Permissions** — Grant microphone access for audio recording
3. **Add API Keys** — Configure your AI provider keys in the Key Vault

### Adding API Keys

Navigate to **Settings → Key Vault** to add your API keys:

| Provider | Get Your Key |
|----------|--------------|
| OpenAI | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| Anthropic | [console.anthropic.com](https://console.anthropic.com/) |
| Google | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| Deepgram | [console.deepgram.com](https://console.deepgram.com/) |
| AssemblyAI | [assemblyai.com/dashboard](https://www.assemblyai.com/dashboard/) |

### Preferences

Customize Briefed in **Settings → Preferences**:

- **Default Transcription Provider** — Choose your preferred transcription service
- **Default Extraction Provider** — Choose your preferred AI for task extraction
- **Auto-Transcribe** — Automatically transcribe after recording
- **Haptic Feedback** — Toggle haptic responses

---

## 📖 Usage

### Capturing Tasks via Audio

1. Open Briefed and navigate to the **Capture** tab
2. Tap the large **microphone button** to start recording
3. Speak your notes naturally:
   > "Raj said fix the login bug by EOD. Client wants the export feature by Friday. Review Mike's PR when you get a chance. Schedule a sync with the design team tomorrow."
4. Tap **Stop** when finished
5. Review and edit the transcript if needed
6. Tap **Extract Tasks** — AI processes your notes
7. View your organized task board!

### Capturing Tasks via Text

1. Navigate to the **Capture** tab
2. Tap the **text input** area
3. Paste or type your meeting notes
4. Tap **Extract Tasks**
5. Done! Tasks appear on your board

### Managing Tasks

| Action | How |
|--------|-----|
| **Mark Complete** | Tap the checkbox on a task card |
| **Delete Task** | Swipe left on the task card |
| **View Details** | Tap the task card |
| **Change Priority** | Tap task → Edit → Select new priority |
| **View Session** | Tap session card in History tab |

### Exporting Tasks

- **Copy to Clipboard** — Tap the share icon → "Copy as Text"
- Perfect for pasting into Slack, email, or other apps

---

## 🏗️ Architecture

```
briefed/
├── app/                      # Expo Router screens
│   ├── (tabs)/              # Tab navigation
│   │   ├── index.tsx        # Home / Task Board
│   │   ├── capture.tsx      # Audio/Text Capture
│   │   ├── history.tsx      # Session History
│   │   └── settings.tsx     # Settings Hub
│   ├── onboarding/          # First-time user flow
│   ├── session/[id].tsx     # Session detail view
│   ├── task/[id].tsx        # Task detail view
│   └── settings/            # Settings sub-screens
│       ├── keys.tsx         # Key Vault
│       ├── preferences.tsx  # User preferences
│       └── about.tsx        # About screen
├── src/
│   ├── components/          # Reusable UI components
│   ├── constants/           # App constants & config
│   ├── db/                  # WatermelonDB setup
│   │   ├── models/          # Database models
│   │   ├── repositories/    # Data access layer
│   │   └── schema.ts        # Database schema
│   ├── services/            # Business logic
│   │   ├── api/             # API clients & providers
│   │   │   ├── extraction/  # Task extraction providers
│   │   │   └── transcription/ # Audio transcription
│   │   ├── audio/           # Audio recording & processing
│   │   ├── BiometricAuthService.ts
│   │   └── SentryService.ts # Error monitoring
│   ├── store/               # Zustand stores
│   ├── types/               # TypeScript types
│   └── utils/               # Helper utilities
└── assets/                  # Images, fonts, etc.
```

### Data Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                         USER INPUT                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │  Audio Rec   │  │ File Upload  │  │ Text Input   │          │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘          │
│         │                 │                 │                   │
│         ▼                 ▼                 │                   │
│  ┌─────────────────────────────────────┐    │                   │
│  │      TRANSCRIPTION SERVICE          │    │                   │
│  │  (Whisper / Deepgram / AssemblyAI)  │    │                   │
│  └──────────────────┬──────────────────┘    │                   │
│                     │                       │                   │
│                     ▼                       ▼                   │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    TRANSCRIPT                            │   │
│  │         (User can review & edit before extraction)       │   │
│  └────────────────────────────┬────────────────────────────┘   │
│                               │                                 │
│                               ▼                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              TASK EXTRACTION SERVICE                     │   │
│  │           (GPT-4o / Claude / Gemini)                     │   │
│  │                                                          │   │
│  │  Output: [{ task, priority, category, deadline,          │   │
│  │            assignee, confidence }]                       │   │
│  └────────────────────────────┬────────────────────────────┘   │
│                               │                                 │
│                               ▼                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    TASK BOARD                            │   │
│  │         ┌────────┐  ┌────────┐  ┌────────┐              │   │
│  │         │  HIGH  │  │ MEDIUM │  │  LOW   │              │   │
│  │         └────────┘  └────────┘  └────────┘              │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│                     STORAGE: WatermelonDB                       │
│                     (Offline-first, always available)           │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔌 API Providers

### Transcription Services

| Provider | Model | Speed | Accuracy | Cost |
|----------|-------|-------|----------|------|
| **OpenAI Whisper** | whisper-1 | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ | $$ |
| **Deepgram** | nova-2 | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | $ |
| **AssemblyAI** | universal | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | $$ |

### Extraction Services

| Provider | Model | Quality | Speed | Cost |
|----------|-------|---------|-------|------|
| **OpenAI** | gpt-4o | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | $$$ |
| **Anthropic** | claude-3.5-sonnet | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | $$$ |
| **Google** | gemini-2.0-flash | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | $ |

---

## 🔒 Security

### Key Vault

Your API keys are never stored in plain text:

- **iOS**: Keys stored in **Keychain** via Expo SecureStore
- **Android**: Keys stored in **Keystore** with hardware-backed encryption
- **Never logged**: Keys are masked in all debug output
- **Biometric protection**: Optional Face ID / Touch ID required to view keys

### Screen Capture Prevention

The Key Vault screen prevents screen capture and recording:
- Android: Uses `FLAG_SECURE` equivalent
- iOS: Uses `ScreenCapture` module to prevent screenshots

### Biometric Lock

Enable in Settings for an extra layer of protection:
- App requires biometric authentication on launch
- Falls back to device passcode if biometrics unavailable
- Keys protected separately in Key Vault

### Error Monitoring

Sentry integration with automatic PII scrubbing:
- API keys removed from all error reports
- Transcript content scrubbed
- User identifiers hashed
- No sensitive data leaves the device

---

## 💻 Development

### Scripts

```bash
# Start development server
npm start

# Run on specific platform
npm run ios
npm run android
npm run web

# Type checking
npm run typecheck

# Linting
npm run lint
npm run lint:fix

# Formatting
npm run format
```

### Project Conventions

- **TypeScript**: Strict mode enabled, zero `any` types
- **File naming**: `kebab-case.tsx` for components, `PascalCase.tsx` for screens
- **Imports**: Use `@/` alias for `src/` imports
- **Styles**: NativeWind (Tailwind CSS classes)
- **Database**: WatermelonDB models with decorators

### Environment Variables

Create a `.env` file (not committed):

```env
APP_ENV=development
SENTRY_DSN=https://your-sentry-dsn
EAS_PROJECT_ID=your-project-id
```

> Note: API keys are managed in-app, not via environment variables.

---

## 📋 Task Categories

| Category | Emoji | Description |
|----------|-------|-------------|
| **Client** | 📁 | Tasks for external clients |
| **Dev** | 💻 | Technical work, bugs, features |
| **Meeting** | 📅 | Scheduled calls and syncs |
| **Review** | 👀 | PRs, documents, deliverables |
| **Urgent** | ⚡ | Time-sensitive, high stakes |
| **General** | 📌 | Everything else |

---

## 🗺️ Roadmap

### v1.0 (Current)
- ✅ Live audio recording
- ✅ Audio file upload
- ✅ Text input
- ✅ AI task extraction
- ✅ Priority-grouped task board
- ✅ Mark done / delete tasks
- ✅ Session history
- ✅ Export to clipboard
- ✅ Offline-first
- ✅ Biometric lock
- ✅ Key Vault

### v2.0 (Planned)
- 🔲 Drag & drop re-prioritization
- 🔲 PDF export
- 🔲 Edit tasks inline
- 🔲 Direct calendar integration
- 🔲 User accounts & cloud sync
- 🔲 Jira / Notion / Linear integration
- 🔲 Recurring task detection

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines

- Run `npm run typecheck` before committing
- Ensure `npm run lint` passes with no errors
- Follow the existing code style
- Add comments for complex logic
- Update documentation for API changes

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- [Expo](https://expo.dev/) for the amazing React Native tooling
- [OpenAI](https://openai.com/) for Whisper and GPT-4o
- [Anthropic](https://anthropic.com/) for Claude
- [Nozbe](https://nozbe.com/) for WatermelonDB
- [Tailwind Labs](https://tailwindcss.com/) for NativeWind

---

<p align="center">
  Made with ❤️ by <a href="https://github.com/Rcidshacker">Rcidshacker</a>
</p>

<p align="center">
  <a href="https://github.com/Rcidshacker/briefed/issues">Report Bug</a> •
  <a href="https://github.com/Rcidshacker/briefed/issues">Request Feature</a>
</p>
