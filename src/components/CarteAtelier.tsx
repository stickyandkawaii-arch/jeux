import React from 'react';
import { Gamepad2 } from 'lucide-react';
import { getThemeUiTokens, useSiteTheme } from '../utils/siteTheme';
const jeux = {
  "vitraux": [
    "Les vitraux de Valbrume",
    "Fais pivoter les fragments pour raccorder chaque motif.",
    "LOGIQUE"
  ],
  "jardin": [
    "Le jardin municipal",
    "Plante les arbres sans qu’ils se touchent, même en diagonale.",
    "LOGIQUE"
  ],
  "lumieres": [
    "Les lumières de Valbrume",
    "Allume toutes les fenêtres avec le moins de gestes possible.",
    "LOGIQUE"
  ],
  "reserve": [
    "La réserve de la papeterie",
    "Pousse les cartons à leur place sans te coincer entre deux piles.",
    "LOGIQUE"
  ],
  "gare": [
    "Le chef de gare",
    "Règle les aiguillages et guide chaque train jusqu’au bon quai.",
    "LOGIQUE"
  ],
  "beffroi": [
    "Le mécanisme du beffroi",
    "Tourne les rouages pour remettre les aiguilles à la verticale.",
    "LOGIQUE"
  ],
  "fenetres": [
    "Les fenêtres de Valbrume",
    "Croise les témoignages pour retrouver qui a décoré chaque fenêtre.",
    "LOGIQUE"
  ],
  "croises": [
    "Mots croisés",
    "Choisis une définition ou une case, puis saisis le mot entier.",
    "MOTS"
  ],
  "meles": [
    "Mots mêlés",
    "Touche la première puis la dernière lettre de chaque mot caché.",
    "MOTS"
  ],
  "mystere": [
    "Le mot mystère",
    "Retrouve cinq mots grâce aux définitions avant que les pétales ne tombent.",
    "MOTS"
  ],
  "timbres": [
    "Les timbres de Valbrume",
    "Retourne les timbres pour réunir les paires.",
    "MÉMOIRE"
  ],
  "cartes": [
    "Cartes postales en morceaux",
    "Échange deux fragments pour reconstituer le village.",
    "OBSERVATION"
  ],
  "boutons": [
    "Le solitaire de la mercerie",
    "Fais sauter les boutons pour n’en garder qu’un.",
    "LOGIQUE"
  ]
} as const;

const ReserveThumbnailSvg: React.FC = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 126 448 196" aria-hidden="true" focusable="false" style={{ width: "100%", height: "auto", display: "block" }} className="transition-transform duration-300 group-hover:scale-[1.02]"><rect y="126" width="448" height="196" fill="#73536a"/><g transform="translate(0 128)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#73536a"/><rect x="2" y="2" width="60" height="56" rx="4" fill="#ac7f76"/><rect x="5" y="9" width="54" height="43" rx="3" fill="#604252"/><rect x="2" y="3" width="60" height="5" rx="2" fill="#deb498"/><rect x="2" y="52" width="60" height="5" rx="2" fill="#d7a58a"/><g transform="translate(9 13)"><rect x="0" y="0" width="46" height="18" rx="2" fill="#9f827b"/><rect x="1" y="1" width="44" height="15" rx="2" fill="#d6a88f"/><rect x="14" y="4" width="18" height="8" rx="2" fill="#9b795a"/><rect x="16" y="5" width="14" height="6" rx="1" fill="#ffefd6"/><rect x="20" y="7" width="6" height="2" rx="1" fill="#947368"/></g><g transform="translate(9 32)"><rect x="0" y="0" width="46" height="18" rx="2" fill="#8a788b"/><rect x="1" y="1" width="44" height="15" rx="2" fill="#baabc1"/><rect x="14" y="4" width="18" height="8" rx="2" fill="#9b795a"/><rect x="16" y="5" width="14" height="6" rx="1" fill="#ffefd6"/><rect x="20" y="7" width="6" height="2" rx="1" fill="#947368"/></g></g><g transform="translate(64 128)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#f8dfbe"/><path d="M0 0H64V64M0 32H64" fill="none" stroke="#d6ae90" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 7H29M35 54H51" fill="none" stroke="#eec9a6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></g><g transform="translate(128 128)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#73536a"/><rect x="2" y="2" width="60" height="56" rx="4" fill="#ac7f76"/><rect x="5" y="9" width="54" height="43" rx="3" fill="#604252"/><rect x="2" y="3" width="60" height="5" rx="2" fill="#deb498"/><rect x="2" y="52" width="60" height="5" rx="2" fill="#d7a58a"/><g transform="translate(9 13)"><rect x="0" y="0" width="46" height="18" rx="2" fill="#9f827b"/><rect x="1" y="1" width="44" height="15" rx="2" fill="#d6a88f"/><rect x="14" y="4" width="18" height="8" rx="2" fill="#9b795a"/><rect x="16" y="5" width="14" height="6" rx="1" fill="#ffefd6"/><rect x="20" y="7" width="6" height="2" rx="1" fill="#947368"/></g><g transform="translate(9 32)"><rect x="0" y="0" width="46" height="18" rx="2" fill="#8a788b"/><rect x="1" y="1" width="44" height="15" rx="2" fill="#baabc1"/><rect x="14" y="4" width="18" height="8" rx="2" fill="#9b795a"/><rect x="16" y="5" width="14" height="6" rx="1" fill="#ffefd6"/><rect x="20" y="7" width="6" height="2" rx="1" fill="#947368"/></g></g><g transform="translate(192 128)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#f8dfbe"/><path d="M0 0H64V64M0 32H64" fill="none" stroke="#d6ae90" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 7H29M35 54H51" fill="none" stroke="#eec9a6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></g><g transform="translate(256 128)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#f5d6b3"/><path d="M0 0H64V64M0 32H64" fill="none" stroke="#d6ae90" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 7H29M35 54H51" fill="none" stroke="#eec9a6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><rect x="7" y="7" width="50" height="50" fill="#ffefdb" rx="8" stroke="#ab495b" strokeWidth="2.5" strokeDasharray="5 3"/><path d="M32 14L50 32L32 50L14 32Z" fill="#bc5367" stroke="none" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"/><path d="M32 21Q32 32 43 32Q32 32 32 43Q32 32 21 32Q32 32 32 21" fill="#ffefd6" stroke="none" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"/></g><g transform="translate(320 128)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#f8dfbe"/><path d="M0 0H64V64M0 32H64" fill="none" stroke="#d6ae90" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 7H29M35 54H51" fill="none" stroke="#eec9a6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></g><g transform="translate(384 128)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#73536a"/><rect x="2" y="2" width="60" height="56" rx="4" fill="#ac7f76"/><rect x="5" y="9" width="54" height="43" rx="3" fill="#604252"/><rect x="2" y="3" width="60" height="5" rx="2" fill="#deb498"/><rect x="2" y="52" width="60" height="5" rx="2" fill="#d7a58a"/><g transform="translate(9 13)"><rect x="0" y="0" width="46" height="18" rx="2" fill="#9f827b"/><rect x="1" y="1" width="44" height="15" rx="2" fill="#d6a88f"/><rect x="14" y="4" width="18" height="8" rx="2" fill="#9b795a"/><rect x="16" y="5" width="14" height="6" rx="1" fill="#ffefd6"/><rect x="20" y="7" width="6" height="2" rx="1" fill="#947368"/></g><g transform="translate(9 32)"><rect x="0" y="0" width="46" height="18" rx="2" fill="#8a788b"/><rect x="1" y="1" width="44" height="15" rx="2" fill="#baabc1"/><rect x="14" y="4" width="18" height="8" rx="2" fill="#9b795a"/><rect x="16" y="5" width="14" height="6" rx="1" fill="#ffefd6"/><rect x="20" y="7" width="6" height="2" rx="1" fill="#947368"/></g></g><g transform="translate(0 192)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#73536a"/><rect x="2" y="2" width="60" height="56" rx="4" fill="#ac7f76"/><rect x="5" y="9" width="54" height="43" rx="3" fill="#604252"/><rect x="2" y="3" width="60" height="5" rx="2" fill="#deb498"/><rect x="2" y="52" width="60" height="5" rx="2" fill="#d7a58a"/><g transform="translate(9 13)"><rect x="0" y="0" width="46" height="18" rx="2" fill="#9f827b"/><rect x="1" y="1" width="44" height="15" rx="2" fill="#d6a88f"/><rect x="14" y="4" width="18" height="8" rx="2" fill="#9b795a"/><rect x="16" y="5" width="14" height="6" rx="1" fill="#ffefd6"/><rect x="20" y="7" width="6" height="2" rx="1" fill="#947368"/></g><g transform="translate(9 32)"><rect x="0" y="0" width="46" height="18" rx="2" fill="#8a788b"/><rect x="1" y="1" width="44" height="15" rx="2" fill="#baabc1"/><rect x="14" y="4" width="18" height="8" rx="2" fill="#9b795a"/><rect x="16" y="5" width="14" height="6" rx="1" fill="#ffefd6"/><rect x="20" y="7" width="6" height="2" rx="1" fill="#947368"/></g></g><g transform="translate(64 192)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#f5d6b3"/><path d="M0 0H64V64M0 32H64" fill="none" stroke="#d6ae90" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 7H29M35 54H51" fill="none" stroke="#eec9a6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></g><g transform="translate(128 192)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#f8dfbe"/><path d="M0 0H64V64M0 32H64" fill="none" stroke="#d6ae90" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 7H29M35 54H51" fill="none" stroke="#eec9a6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><ellipse cx="32" cy="56" rx="27" ry="6" fill="#773c42" opacity=".19"/><rect x="6" y="9" width="52" height="51" rx="6" fill="#583f50"/><rect x="8" y="10" width="48" height="47" rx="5" fill="#bd7146"/><rect x="7" y="5" width="50" height="45" rx="5" fill="#583f50"/><rect x="9" y="7" width="46" height="41" rx="4" fill="#edb16e"/><rect x="11" y="9" width="42" height="3" rx="1" fill="#ffce94"/><path d="M9 29H55M32 8V56" fill="none" stroke="#ffefd6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><path d="M32 28C14 26 24 11 32 28C40 11 50 26 32 28L24 36M32 28L40 36" fill="none" stroke="#ffefd6" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/><path d="M13 14H25V22H13Z" fill="#ffefd6" stroke="none" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"/><path d="M14 15L19 19L24 15" fill="none" stroke="#cb6b78" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/></g><g transform="translate(192 192)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#f5d6b3"/><path d="M0 0H64V64M0 32H64" fill="none" stroke="#d6ae90" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 7H29M35 54H51" fill="none" stroke="#eec9a6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><ellipse cx="32" cy="56" rx="27" ry="6" fill="#773c42" opacity=".19"/><path d="M10 55Q10 35 32 36Q54 35 54 55L47 59H17Z" fill="#ffedcf" stroke="#583f50" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/><rect x="19" y="41" width="26" height="18" rx="4" fill="#397b74"/><rect x="21" y="48" width="22" height="10" rx="2" fill="#55978c"/><rect x="27" y="50" width="10" height="5" rx="1" fill="#ffefd6"/><circle cx="16" cy="54" r="4" fill="#ffccaa"/><circle cx="48" cy="54" r="4" fill="#ffccaa"/><circle cx="38" cy="11" r="11" fill="#583f50"/><circle cx="38" cy="10" r="8" fill="#945645"/><path d="M24 13L52 4" fill="none" stroke="#583f50" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/><path d="M24 13L52 4" fill="none" stroke="#ffcb62" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M49 5L52 4" fill="none" stroke="#cb6b78" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><circle cx="32" cy="28" r="21" fill="#583f50"/><circle cx="32" cy="29" r="18" fill="#ffd7af"/><path d="M13 29Q11 9 32 9Q54 9 51 31Q39 25 36 18Q29 28 13 29" fill="#845048" stroke="#583f50" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M18 22Q20 15 28 14" fill="none" stroke="#bc7e60" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="24" cy="33" r="1.9" fill="#583f50"/><circle cx="40" cy="33" r="1.9" fill="#583f50"/><path d="M29 38Q32 41 35 38" fill="none" stroke="#583f50" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><rect x="17" y="36" width="7" height="3" rx="1.5" fill="#ec9a82"/><rect x="40" y="36" width="7" height="3" rx="1.5" fill="#ec9a82"/></g><g transform="translate(256 192)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#f8dfbe"/><path d="M0 0H64V64M0 32H64" fill="none" stroke="#d6ae90" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 7H29M35 54H51" fill="none" stroke="#eec9a6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></g><g transform="translate(320 192)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#f5d6b3"/><path d="M0 0H64V64M0 32H64" fill="none" stroke="#d6ae90" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 7H29M35 54H51" fill="none" stroke="#eec9a6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><ellipse cx="32" cy="56" rx="27" ry="6" fill="#773c42" opacity=".19"/><rect x="6" y="9" width="52" height="51" rx="6" fill="#583f50"/><rect x="8" y="10" width="48" height="47" rx="5" fill="#bd7146"/><rect x="7" y="5" width="50" height="45" rx="5" fill="#583f50"/><rect x="9" y="7" width="46" height="41" rx="4" fill="#edb16e"/><rect x="11" y="9" width="42" height="3" rx="1" fill="#ffce94"/><path d="M9 29H55M32 8V56" fill="none" stroke="#ffefd6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><path d="M32 28C14 26 24 11 32 28C40 11 50 26 32 28L24 36M32 28L40 36" fill="none" stroke="#ffefd6" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/><path d="M13 14H25V22H13Z" fill="#ffefd6" stroke="none" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"/><path d="M14 15L19 19L24 15" fill="none" stroke="#cb6b78" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/></g><g transform="translate(384 192)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#73536a"/><rect x="2" y="2" width="60" height="56" rx="4" fill="#ac7f76"/><rect x="5" y="9" width="54" height="43" rx="3" fill="#604252"/><rect x="2" y="3" width="60" height="5" rx="2" fill="#deb498"/><rect x="2" y="52" width="60" height="5" rx="2" fill="#d7a58a"/><rect x="11" y="44" width="41" height="7" rx="2" fill="#a69acc"/><rect x="14" y="38" width="34" height="6" rx="1" fill="#ffefd6"/><rect x="19" y="31" width="24" height="7" rx="2" fill="#cb6b78"/><path d="M32 29Q14 31 12 14Q27 14 32 29M32 28Q33 10 51 12Q49 27 32 28" fill="#91bca1" stroke="none" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"/><path d="M32 29Q21 12 33 6Q43 15 32 29" fill="#519288" stroke="none" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"/><path d="M23 23H42L39 35H26Z" fill="#df9775" stroke="none" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"/><rect x="21" y="22" width="23" height="4" rx="2" fill="#ffcb94"/></g><g transform="translate(0 256)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#73536a"/><rect x="2" y="2" width="60" height="56" rx="4" fill="#ac7f76"/><rect x="5" y="9" width="54" height="43" rx="3" fill="#604252"/><rect x="2" y="3" width="60" height="5" rx="2" fill="#deb498"/><rect x="2" y="52" width="60" height="5" rx="2" fill="#d7a58a"/><g transform="translate(7 20)"><rect x="0" y="0" width="7" height="32" rx="1.5" fill="#ddd0ed"/><rect x="1" y="4" width="5" height="2" rx="0" fill="#ffefd6"/><rect x="1" y="26" width="5" height="1.5" rx="0" fill="#ffefd6"/></g><g transform="translate(15 24)"><rect x="0" y="0" width="7" height="28" rx="1.5" fill="#6292a1"/><rect x="1" y="4" width="5" height="2" rx="0" fill="#ffefd6"/><rect x="1" y="22" width="5" height="1.5" rx="0" fill="#ffefd6"/></g><g transform="translate(23 28)"><rect x="0" y="0" width="7" height="24" rx="1.5" fill="#cb6b78"/><rect x="1" y="4" width="5" height="2" rx="0" fill="#ffefd6"/><rect x="1" y="18" width="5" height="1.5" rx="0" fill="#ffefd6"/></g><g transform="translate(31 15)"><rect x="0" y="0" width="7" height="37" rx="1.5" fill="#f1b56c"/><rect x="1" y="4" width="5" height="2" rx="0" fill="#ffefd6"/><rect x="1" y="31" width="5" height="1.5" rx="0" fill="#ffefd6"/></g><g transform="translate(39 19)"><rect x="0" y="0" width="7" height="33" rx="1.5" fill="#a69acc"/><rect x="1" y="4" width="5" height="2" rx="0" fill="#ffefd6"/><rect x="1" y="27" width="5" height="1.5" rx="0" fill="#ffefd6"/></g><g transform="translate(47 23)"><rect x="0" y="0" width="7" height="29" rx="1.5" fill="#89bcae"/><rect x="1" y="4" width="5" height="2" rx="0" fill="#ffefd6"/><rect x="1" y="23" width="5" height="1.5" rx="0" fill="#ffefd6"/></g></g><g transform="translate(64 256)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#f8dfbe"/><path d="M0 0H64V64M0 32H64" fill="none" stroke="#d6ae90" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 7H29M35 54H51" fill="none" stroke="#eec9a6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><rect x="7" y="7" width="50" height="50" fill="#ffefdb" rx="8" stroke="#ab495b" strokeWidth="2.5" strokeDasharray="5 3"/><path d="M32 14L50 32L32 50L14 32Z" fill="#bc5367" stroke="none" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"/><path d="M32 21Q32 32 43 32Q32 32 32 43Q32 32 21 32Q32 32 32 21" fill="#ffefd6" stroke="none" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"/></g><g transform="translate(128 256)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#f5d6b3"/><path d="M0 0H64V64M0 32H64" fill="none" stroke="#d6ae90" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 7H29M35 54H51" fill="none" stroke="#eec9a6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></g><g transform="translate(192 256)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#f8dfbe"/><path d="M0 0H64V64M0 32H64" fill="none" stroke="#d6ae90" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 7H29M35 54H51" fill="none" stroke="#eec9a6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></g><g transform="translate(256 256)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#73536a"/><rect x="2" y="2" width="60" height="56" rx="4" fill="#ac7f76"/><rect x="5" y="9" width="54" height="43" rx="3" fill="#604252"/><rect x="2" y="3" width="60" height="5" rx="2" fill="#deb498"/><rect x="2" y="52" width="60" height="5" rx="2" fill="#d7a58a"/><g transform="translate(9 13)"><rect x="0" y="0" width="46" height="18" rx="2" fill="#9f827b"/><rect x="1" y="1" width="44" height="15" rx="2" fill="#d6a88f"/><rect x="14" y="4" width="18" height="8" rx="2" fill="#9b795a"/><rect x="16" y="5" width="14" height="6" rx="1" fill="#ffefd6"/><rect x="20" y="7" width="6" height="2" rx="1" fill="#947368"/></g><g transform="translate(9 32)"><rect x="0" y="0" width="46" height="18" rx="2" fill="#8a788b"/><rect x="1" y="1" width="44" height="15" rx="2" fill="#baabc1"/><rect x="14" y="4" width="18" height="8" rx="2" fill="#9b795a"/><rect x="16" y="5" width="14" height="6" rx="1" fill="#ffefd6"/><rect x="20" y="7" width="6" height="2" rx="1" fill="#947368"/></g></g><g transform="translate(320 256)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#f8dfbe"/><path d="M0 0H64V64M0 32H64" fill="none" stroke="#d6ae90" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 7H29M35 54H51" fill="none" stroke="#eec9a6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></g><g transform="translate(384 256)" ><rect x="0" y="0" width="64" height="64" rx="0" fill="#73536a"/><rect x="2" y="2" width="60" height="56" rx="4" fill="#ac7f76"/><rect x="5" y="9" width="54" height="43" rx="3" fill="#604252"/><rect x="2" y="3" width="60" height="5" rx="2" fill="#deb498"/><rect x="2" y="52" width="60" height="5" rx="2" fill="#d7a58a"/><g transform="translate(7 29)"><rect x="0" y="0" width="7" height="23" rx="1.5" fill="#ddd0ed"/><rect x="1" y="4" width="5" height="2" rx="0" fill="#ffefd6"/><rect x="1" y="17" width="5" height="1.5" rx="0" fill="#ffefd6"/></g><g transform="translate(15 16)"><rect x="0" y="0" width="7" height="36" rx="1.5" fill="#6292a1"/><rect x="1" y="4" width="5" height="2" rx="0" fill="#ffefd6"/><rect x="1" y="30" width="5" height="1.5" rx="0" fill="#ffefd6"/></g><g transform="translate(23 20)"><rect x="0" y="0" width="7" height="32" rx="1.5" fill="#cb6b78"/><rect x="1" y="4" width="5" height="2" rx="0" fill="#ffefd6"/><rect x="1" y="26" width="5" height="1.5" rx="0" fill="#ffefd6"/></g><g transform="translate(31 24)"><rect x="0" y="0" width="7" height="28" rx="1.5" fill="#f1b56c"/><rect x="1" y="4" width="5" height="2" rx="0" fill="#ffefd6"/><rect x="1" y="22" width="5" height="1.5" rx="0" fill="#ffefd6"/></g><g transform="translate(39 28)"><rect x="0" y="0" width="7" height="24" rx="1.5" fill="#a69acc"/><rect x="1" y="4" width="5" height="2" rx="0" fill="#ffefd6"/><rect x="1" y="18" width="5" height="1.5" rx="0" fill="#ffefd6"/></g><g transform="translate(47 15)"><rect x="0" y="0" width="7" height="37" rx="1.5" fill="#89bcae"/><rect x="1" y="4" width="5" height="2" rx="0" fill="#ffefd6"/><rect x="1" y="31" width="5" height="1.5" rx="0" fill="#ffefd6"/></g></g></svg>
);

export const CarteAtelier: React.FC<{visuel:keyof typeof jeux;onPlay:()=>void;admin?:React.ReactNode}> = ({visuel,onPlay,admin}) => {
 const [titre,description,categorie]=jeux[visuel];
 const imgSrc =
   visuel === 'beffroi'
     ? '/apercus/beffroi-nuit-v2.svg'
     : visuel === 'croises' || visuel === 'meles' || visuel === 'mystere'
     ? '/apercus/post-' + visuel + '.svg'
     : visuel === 'timbres' || visuel === 'cartes' || visuel === 'boutons'
     ? '/apercus/vb-' + visuel + '.svg'
     : '/apercus/' + visuel + '.svg';
 const siteTheme = useSiteTheme();
 const tokens = getThemeUiTokens(siteTheme);
 return (
  <article className="group bg-white hover:bg-[#FDFBF7] border border-[#A8C1D0] hover:border-[#4E82A6] rounded-[20px] overflow-hidden shadow-[0_3px_12px_rgba(33,67,92,0.08)] hover:shadow-[0_6px_18px_rgba(33,67,92,0.12)] transition-all flex flex-col justify-between h-full min-w-0 text-[#19384a]">
   <div className={`${tokens.primaryBgClass} text-[#FAF6EE] px-4 py-1.5 flex items-center justify-between gap-2 text-[11px] font-bold`}>
    <span className="inline-flex items-center gap-1.5 truncate">
     <Gamepad2 className="w-3.5 h-3.5 shrink-0" style={{ color: tokens.highlightHex }} />
     <span className="truncate">Jeu</span>
    </span>
    <span className="tabular-nums whitespace-nowrap shrink-0" style={{ color: tokens.highlightHex }}>
     4 niveaux
    </span>
   </div>
   <div className="p-4 flex flex-col gap-3 flex-1">
    <div className="relative overflow-hidden rounded-xl border border-[#C6D8E3] bg-[#F4F9FC]">
     {visuel === 'reserve' ? (
      <ReserveThumbnailSvg />
     ) : (
      <img
       alt=""
       src={imgSrc}
       loading="lazy"
       decoding="async"
       width="320"
       height="130"
       className="w-full h-auto aspect-[320/130] object-cover object-center block transition-transform duration-300 group-hover:scale-[1.02]"
      />
     )}
    </div>
    <div className="flex flex-col gap-1.5 flex-1">
     <div className="flex items-center justify-between text-[11px] font-bold text-[#38637b]">
      <span>{categorie}　/　4 NIVEAUX</span>
      <span className="text-[#287462]">Gratuit</span>
     </div>
     <h3
      className="font-editorial not-italic font-semibold text-lg leading-snug text-[#19384a] m-0"
     >
      {titre}
     </h3>
     <p className="text-[14px] leading-[1.4] text-[#476070] m-0">
      {description}
     </p>
    </div>
   </div>
   <div className="mt-auto bg-gradient-to-r from-[#EBF4FA] via-[#F4FAFD] to-[#FFFFFF] px-4 py-2.5 border-t border-[#C4D7E3] flex items-center gap-2">
    <button
     type="button"
     aria-label={'Jouer à '+titre}
     onClick={onPlay}
     className="flex-1 border-0 rounded-lg min-h-[40px] px-4 text-white bg-[#275879] hover:bg-[#1E4661] text-[15px] font-semibold cursor-pointer transition-colors shadow-2xs"
    >
     Jouer　→
    </button>
    {admin}
   </div>
  </article>
 );
};
