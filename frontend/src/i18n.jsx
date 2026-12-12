// Texts for the pages clients see (booking page, chat box, manage booking), in 3 languages.
// The owner dashboard is in English for now.
import { useState } from 'react'

export const LANGS = { sq: 'Shqip', mk: 'Македонски', en: 'English' }

const T = {
  sq: {
    loading: 'Duke u ngarkuar…',
    book: 'Rezervo',
    services: 'Shërbimet',
    chooseService: 'Zgjidhni shërbimin',
    chooseStaff: 'Me kë?',
    anyone: 'Kushdo i lirë',
    chooseDay: 'Zgjidhni ditën',
    chooseTime: 'Zgjidhni orën',
    noTimes: 'Nuk ka orë të lira këtë ditë. Provoni një ditë tjetër.',
    yourDetails: 'Të dhënat tuaja',
    name: 'Emri dhe mbiemri',
    phone: 'Numri i telefonit',
    email: 'Email (opsionale)',
    marketing: 'Dua të marr oferta nga salloni (opsionale)',
    confirm: 'Konfirmo rezervimin',
    booking: 'Duke rezervuar…',
    back: 'Kthehu',
    min: 'min',
    hours: 'Orari',
    closed: 'Mbyllur',
    faq: 'Pyetje të shpeshta',
    call: 'Telefono',
    paused: 'Rezervimi online është pezulluar. Ju lutem na telefononi.',
    preview: 'Kjo është vetëm një parapamje. Faqja nuk është publikuar ende.',
    successTitle: 'Rezervimi u konfirmua!',
    successText: 'Ruajeni këtë link për ta anuluar ose ndryshuar terminin:',
    manage: 'Menaxho rezervimin',
    payInSalon: 'Pagesa bëhet në sallon.',
    with: 'me',
    chatTitle: 'Pyetni sallonin',
    chatHello: 'Përshëndetje! Si mund t’ju ndihmoj? Pyesni për çmimet, orarin ose çdo gjë tjetër.',
    chatPlaceholder: 'Shkruani pyetjen…',
    send: 'Dërgo',
    chatError: 'Nuk mund të përgjigjem tani. Ju lutem telefononi sallonin.',
    yourBooking: 'Rezervimi juaj',
    cancelBooking: 'Anulo',
    reschedule: 'Ndrysho orën',
    cancelConfirm: 'A jeni të sigurt që doni ta anuloni?',
    cancelled: 'Ky rezervim është anuluar.',
    tooLate: (h) => `Ndryshimet online janë të mundshme deri ${h} orë para terminit. Ju lutem telefononi sallonin.`,
    saveNewTime: 'Ruaj orën e re',
    rescheduled: 'Ora u ndryshua.',
    bookAgain: 'Rezervo përsëri',
    days: ['E diel', 'E hënë', 'E martë', 'E mërkurë', 'E enjte', 'E premte', 'E shtunë'],
    short: ['Die', 'Hën', 'Mar', 'Mër', 'Enj', 'Pre', 'Sht'],
  },
  mk: {
    loading: 'Се вчитува…',
    book: 'Закажи',
    services: 'Услуги',
    chooseService: 'Изберете услуга',
    chooseStaff: 'Кај кого?',
    anyone: 'Било кој слободен',
    chooseDay: 'Изберете ден',
    chooseTime: 'Изберете време',
    noTimes: 'Нема слободни термини овој ден. Пробајте друг ден.',
    yourDetails: 'Ваши податоци',
    name: 'Име и презиме',
    phone: 'Телефонски број',
    email: 'Е-пошта (по избор)',
    marketing: 'Сакам да добивам понуди од салонот (по избор)',
    confirm: 'Потврди термин',
    booking: 'Се закажува…',
    back: 'Назад',
    min: 'мин',
    hours: 'Работно време',
    closed: 'Затворено',
    faq: 'Чести прашања',
    call: 'Јави се',
    paused: 'Онлајн закажувањето е паузирано. Ве молиме јавете ни се.',
    preview: 'Ова е само преглед. Страницата сè уште не е објавена.',
    successTitle: 'Терминот е потврден!',
    successText: 'Зачувајте го овој линк за да го откажете или промените терминот:',
    manage: 'Управувај со терминот',
    payInSalon: 'Плаќањето е во салонот.',
    with: 'кај',
    chatTitle: 'Прашајте го салонот',
    chatHello: 'Здраво! Како можам да помогнам? Прашајте за цени, работно време или било што друго.',
    chatPlaceholder: 'Напишете прашање…',
    send: 'Испрати',
    chatError: 'Не можам да одговорам сега. Ве молиме јавете се во салонот.',
    yourBooking: 'Вашиот термин',
    cancelBooking: 'Откажи',
    reschedule: 'Промени време',
    cancelConfirm: 'Дали сте сигурни дека сакате да откажете?',
    cancelled: 'Овој термин е откажан.',
    tooLate: (h) => `Онлајн промени се можни до ${h} часа пред терминот. Ве молиме јавете се во салонот.`,
    saveNewTime: 'Зачувај ново време',
    rescheduled: 'Времето е променето.',
    bookAgain: 'Закажи повторно',
    days: ['Недела', 'Понеделник', 'Вторник', 'Среда', 'Четврток', 'Петок', 'Сабота'],
    short: ['Нед', 'Пон', 'Вто', 'Сре', 'Чет', 'Пет', 'Саб'],
  },
  en: {
    loading: 'Loading…',
    book: 'Book',
    services: 'Services',
    chooseService: 'Choose a service',
    chooseStaff: 'With whom?',
    anyone: 'Anyone available',
    chooseDay: 'Choose a day',
    chooseTime: 'Choose a time',
    noTimes: 'No free times on this day. Please try another day.',
    yourDetails: 'Your details',
    name: 'Full name',
    phone: 'Phone number',
    email: 'Email (optional)',
    marketing: 'I’d like to receive offers from the salon (optional)',
    confirm: 'Confirm booking',
    booking: 'Booking…',
    back: 'Back',
    min: 'min',
    hours: 'Opening hours',
    closed: 'Closed',
    faq: 'Questions & answers',
    call: 'Call',
    paused: 'Online booking is paused. Please call us.',
    preview: 'This is a preview. The page is not published yet.',
    successTitle: 'Booking confirmed!',
    successText: 'Save this link to cancel or change your booking:',
    manage: 'Manage booking',
    payInSalon: 'You pay in the salon.',
    with: 'with',
    chatTitle: 'Ask the salon',
    chatHello: 'Hi! How can I help? Ask about prices, opening hours or anything else.',
    chatPlaceholder: 'Type your question…',
    send: 'Send',
    chatError: 'I can’t answer right now. Please call the salon.',
    yourBooking: 'Your booking',
    cancelBooking: 'Cancel',
    reschedule: 'Change time',
    cancelConfirm: 'Are you sure you want to cancel?',
    cancelled: 'This booking is cancelled.',
    tooLate: (h) => `Online changes are possible until ${h} hours before. Please call the salon.`,
    saveNewTime: 'Save new time',
    rescheduled: 'Your time was changed.',
    bookAgain: 'Book again',
    days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    short: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  },
}

function initialLang() {
  try {
    const saved = localStorage.getItem('ora-lang')
    if (saved && T[saved]) return saved
  } catch {
    // storage blocked: fall through
  }
  const browser = (navigator.language || 'sq').slice(0, 2)
  return T[browser] ? browser : 'sq'
}

export function useLang() {
  const [lang, setLangState] = useState(initialLang)
  const setLang = (l) => {
    setLangState(l)
    try {
      localStorage.setItem('ora-lang', l)
    } catch {
      // ignore
    }
  }
  return [lang, setLang, T[lang]]
}

export const texts = (lang) => T[lang] ?? T.en

export function LangSwitch({ lang, setLang }) {
  return (
    <div className="lang-switch" role="group" aria-label="Language">
      {Object.entries(LANGS).map(([code, label]) => (
        <button key={code} type="button" aria-pressed={lang === code} onClick={() => setLang(code)}>
          {label}
        </button>
      ))}
    </div>
  )
}
