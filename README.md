# Rank Anything

A serverless web application for ranking items using pairwise comparisons and the Kemeny–Young voting method.

## Features

- Create ranking lists with multiple items
- Share voting links with others
- Pairwise comparison voting interface
- Automatic ranking calculation using Kemeny–Young method
- Support for both exact (small lists) and approximate (large lists) algorithms

## Architecture

- **Frontend**: React.js with Vite
- **Backend**: Firebase Functions (Python)
- **Database**: Firebase Firestore
- **Voting Method**: Kemeny–Young (exact for <10 items, approximation for larger lists)

## Setup

### Prerequisites

- Node.js 18+ (or 20+ recommended)
- Python 3.11
- Firebase CLI (`npm install -g firebase-tools`)
- Firebase project

### Installation

1. **Install frontend dependencies:**
   ```bash
   cd frontend
   npm install
   ```

2. **Install Firebase Functions dependencies:**
   ```bash
   cd functions
   pip install -r requirements.txt
   ```

3. **Configure Firebase:**
   - Create a Firebase project at https://console.firebase.google.com
   - Update `frontend/src/firebase.js` with your Firebase configuration
   - Login to Firebase CLI: `firebase login`
   - Initialize project: `firebase init` (select Firestore, Functions, Hosting)

### Development

1. **Start frontend dev server:**
   ```bash
   cd frontend
   npm run dev
   ```

2. **Start Firebase emulators (for local testing):**
   ```bash
   firebase emulators:start
   ```

### Deployment

1. **Deploy to Firebase:**
   ```bash
   firebase deploy
   ```

   This will deploy:
   - Firestore rules
   - Firebase Functions
   - Frontend hosting

## Usage

1. **Create a list**: Go to `/create` and enter a list name and items
2. **Share voting link**: Copy the `/vote/:id` link and share it
3. **Vote**: Users compare items pairwise and submit their preferences
4. **View results**: Go to `/results/:id` to see the final ranking

## Project Structure

```
rank_anything/
├── frontend/          # React frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── CreateList.jsx
│   │   │   ├── VotePage.jsx
│   │   │   └── ResultsPage.jsx
│   │   ├── firebase.js
│   │   └── App.jsx
│   └── package.json
├── functions/         # Firebase Functions (Python)
│   ├── main.py
│   ├── kemeny.py
│   └── requirements.txt
├── firebase.json
└── README.md
```

## Kemeny–Young Algorithm

The Kemeny–Young method finds the ranking that minimizes the sum of Kendall tau distances to all voters' rankings.

- **Exact algorithm**: Used for lists with <10 items (brute force all permutations)
- **Approximation**: Used for larger lists (Borda count + local search)

## License

MIT

