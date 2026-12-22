// Same values as the web app (src/lib/constants.js and src/index.css in the web code).

// Digits in the email code. Must match Supabase, Authentication, Email, "Email OTP Length" (6 on 11 Nov).
export const OTP_LENGTH = 6

// Pages of the website that the sign-up form links to.
export const SITE = 'https://jambaconsult.com'

export const colors = {
  orange: '#FFB02E',
  green: '#B2DE2B',
  orangeSoft: '#FFF1D6',
  greenSoft: '#F1FAD3',
  page: '#FBFAF1',
  ink: '#1f1f1f',
  orangeInk: '#a35400', // links and actions
  brown: '#8f4a00',     // icons and words on soft orange
  greenInk: '#4a6600',
  muted: '#5c5c5c',
  line: '#d9d6c8',      // borders of boxes to type in
  soft: '#ece9dc',      // thin lines between rows
  track: '#f1efe2',     // behind switches and close buttons
  error: '#b91c1c',
}

// Fields of study (same list and order as the website).
export const FIELDS = ['Computing', 'Engineering', 'Business', 'Health', 'Science', 'Arts', 'Law', 'Education', 'Agriculture', 'Social Sciences']

// Icons for the fields (Ionicons).
export const FIELD_ICONS = {
  Computing: 'laptop-outline', Engineering: 'construct-outline', Business: 'briefcase-outline', Health: 'medkit-outline', Science: 'flask-outline',
  Arts: 'color-palette-outline', Law: 'library-outline', Education: 'school-outline', Agriculture: 'leaf-outline', 'Social Sciences': 'people-outline',
}

// Study levels as stored, with the word students see.
export const LEVELS = [['Undergraduate', "Bachelor's"], ['Diploma', 'Diploma'], ['Certificate', 'Certificate'], ['Masters', 'Masters'], ['Graduate Certificate', 'Graduate certificate']]
export const levelName = (l) => LEVELS.find(([v]) => v === l)?.[1] || l || ''

export const SCHOOLS_PAGE = 12
export const PROGRAMS_PAGE = 20

// WASSCE grades and subjects (same as the website).
export const GRADES = ['A1', 'B2', 'B3', 'C4', 'C5', 'C6', 'D7', 'E8', 'F9']
export const CORE_SUBJECTS = ['English Language', 'Core Mathematics', 'Integrated Science', 'Social Studies']
export const ELECTIVE_SUBJECTS = [
  'Elective Mathematics', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Geography', 'History', 'Government',
  'Literature in English', 'Financial Accounting', 'Business Management', 'French', 'Information and Communication Technology',
  'Applied Electricity', 'Electronics', 'Technical Drawing',
  // Added 14 Nov 2026 for UEAS entry requirements (official PDF).
  'Basic Electronics', 'Computing', 'Computer Science', 'Electrical and Electronic Engineering Technology', 'Engineering',
  'Robotic Engineering', 'Engineering Science', 'Metalwork', 'Woodwork', 'Manufacturing Engineering', 'Aviation and Aerospace Engineering',
  'General Agriculture', 'Animal Husbandry', 'Crop Husbandry', 'Horticulture',
]
export const DISCLAIMER = 'This is guidance, not a guarantee of admission. Always confirm requirements with the school.'

export const SHS_PROGRAMS = ['General Science', 'General Arts', 'Business', 'Visual Arts', 'Home Economics', 'Agriculture', 'Technical']

export const DEGREE_CLASSES = ['First Class', 'Second Class Upper', 'Second Class Lower', 'Third Class', 'Pass']

// Paystack checkout inside the app. On only in the website APK (eas.json profile "website") and the Expo Go preview,
// never in a store build (Google Play and Apple do not allow outside payment in store apps). Owner, 15 Dec 2026.
export const PAYMENTS = process.env.EXPO_PUBLIC_PAYMENTS === '1'

