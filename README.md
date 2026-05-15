# 🏠 HouseMeister

A modern cleaning roster management system for shared flats with cloud persistence via Supabase.

## ✨ Features

- **📅 Smart Roster Management** - Set a start date and automatically generate 8-week cleaning schedules
- **👥 Flatmate Management** - Add, edit, and shuffle flatmate names
- **🎲 Shuffle Protection** - Secret phrase ("hausmeister") + 5-minute cooldown prevents abuse
- **☁️ Cloud Sync** - All settings automatically saved to Supabase
- **🔄 Auto-save** - Changes save automatically with 1-second debounce
- **⏰ Live Clock** - Real-time clock and date display
- **🎨 Modern UI** - Beautiful dark theme with gradient backgrounds
- **📱 Responsive** - Works on all screen sizes

## 🛠️ Tech Stack

- **Frontend**: React 19 + TypeScript + Vite
- **Backend**: Supabase (PostgreSQL + Real-time)
- **Styling**: Inline CSS with modern design patterns
- **Authentication**: Secret phrase protection for sensitive operations

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ installed
- Supabase account (free tier works great)

### Installation

```bash
# Clone the repository
git clone git@github.com:Kellycypher98/Housemeister.git
cd Housemeister

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env.local
```

### Supabase Setup

1. **Create Supabase Project**
   - Go to [supabase.com](https://supabase.com)
   - Create a new project
   - Copy your project URL and anon key

2. **Create Database Table**
   - Go to SQL Editor in Supabase dashboard
   - Run the SQL from `supabase-setup.sql`:
   ```sql
   CREATE TABLE IF NOT EXISTS cleaning_settings (
     id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
     names TEXT NOT NULL,
     start_date DATE NOT NULL,
     created_at TIMESTAMPTZ DEFAULT NOW(),
     updated_at TIMESTAMPTZ DEFAULT NOW()
   );

   ALTER TABLE cleaning_settings ENABLE ROW LEVEL SECURITY;

   CREATE POLICY "Allow all operations on cleaning_settings" ON cleaning_settings
     FOR ALL USING (true) WITH CHECK (true);
   ```

3. **Configure Environment**
   - Update `.env.local` with your Supabase credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```

### Run the App

```bash
# Development
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## 📖 Usage

### Setting Up Your Roster

1. **Set Start Date**: Click "Change" next to the roster start date to set when your cleaning schedule begins
2. **Add Flatmates**: Click "✏️ Edit Names" to add or edit flatmate names
3. **View Schedule**: The system automatically generates an 8-week cleaning schedule
4. **Navigate Weeks**: Click on different weeks to see who's assigned to each zone

### Shuffle Protection

The shuffle feature has multiple protection layers:

1. **5-minute cooldown** - Can only shuffle once every 5 minutes
2. **Confirmation dialog** - Must confirm before shuffling
3. **Secret phrase** - Must enter "hausmeister" to enable shuffle

### Cleaning Zones

The system includes 4 cleaning zones:
- 🍳 Kitchen
- 🚪 Hallway  
- 🚿 Bathroom
- 🗑️ Bins & Recycling

## 🔐 Security Features

- **Secret phrase protection** for shuffle operations
- **Cooldown system** prevents rapid shuffling
- **Row Level Security** on Supabase database
- **Environment variables** for sensitive credentials

## 📦 Project Structure

```
HouseMeister/
├── src/
│   ├── components/
│   │   └── ErrorBoundary.tsx    # Error handling
│   ├── services/
│   │   └── supabase.ts          # Supabase client
│   ├── App.tsx                  # Main app component
│   └── CleaningRoster.tsx       # Main roster component
├── supabase-setup.sql           # Database setup script
├── .env.example                 # Environment template
└── package.json                 # Dependencies
```

## 🌐 Deployment

### Deploy to Vercel

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel
```

### Environment Variables on Vercel

Add these in Vercel dashboard:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

## 🤝 Contributing

Contributions are welcome! Feel free to open issues or submit pull requests.

## 📄 License

This project is open source and available under the MIT License.

## 🎯 Future Enhancements

- [ ] User authentication with Supabase Auth
- [ ] Multiple flat support
- [ ] Email notifications for cleaning reminders
- [ ] Mobile app version
- [ ] Admin dashboard for flat managers

---

Made with ❤️ for flatmates everywhere
