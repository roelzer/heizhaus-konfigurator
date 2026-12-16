// Übernommen aus dem ENERPIPE-CRM (frontend/src/theme.ts, Richtung „Lagekarte“), damit beide Apps gleich aussehen.
// Richtung A „Lageplan“ (E33, docs/DESIGN.md). Werte = design/tokens.json, Abgleich: theme.tokens.test.ts.
// Akzent austauschen (Logo/CI): nur `petrol` ersetzen (Stufe 7 = Akzent) und tokens.json nachziehen.
import {
  AppShell, Badge, Button, Card, Checkbox, Modal, Notification, Paper, SegmentedControl, Table, Tabs, Tooltip,
  createTheme, rem, type CSSVariablesResolver, type MantineColorsTuple,
} from '@mantine/core';

const petrol: MantineColorsTuple = ['#EEF1FD', '#D9E0FB', '#B6C4F7', '#8DA2F2', '#6380EE', '#4262EA', '#2F51E9', '#2446E8', '#1D39BF', '#172E96']; // E79: Kobalt (Richtung „Lagekarte“), Name bleibt für den Austausch über die Skala
const neutral: MantineColorsTuple = ['#F9FAFB', '#F4F6F8', '#EEF1F4', '#DDE3E9', '#7A8998', '#66768A', '#4F5D6B', '#3A4753', '#26333E', '#14212B'];
const gruen: MantineColorsTuple = ['#ECF4F0', '#D5E5DC', '#B5D1C2', '#90BAA3', '#6FA688', '#4F926D', '#318054', '#17703F', '#145F36', '#104E2C'];
const bernstein: MantineColorsTuple = ['#F7F1EB', '#EDE0D1', '#DFC8AD', '#CFAC85', '#C09461', '#B27C3D', '#A5661C', '#9A5300', '#834700', '#6C3A00'];
const rot: MantineColorsTuple = ['#F9EDED', '#F2D7D5', '#E7B9B5', '#DB9590', '#D07770', '#C6584F', '#BC3B31', '#B42318', '#991E14', '#7E1811'];

/** Rollen-Tokens (Namen wie in design/tokens.json → farben). Nur über var(--ep-…) oder theme.other verwenden. */
export const tokens = {
  hintergrund: '#ECEFE8', flaeche: '#FFFFFF', flaeche2: '#F9FAFB', flaeche3: '#EEF1F4',
  linie: '#DDE3E9', linieStark: '#7A8998', text: '#14212B', nebentext: '#4F5D6B',
  akzent: petrol[7], akzentDunkel: petrol[8], akzentHell: '#E8EDFD',
  erfolg: gruen[7], erfolgHell: '#E4F2EA', warnung: bernstein[7], warnungHell: '#FBF0E1', fehler: rot[7], fehlerHell: '#FCE9E7',
  toastFlaeche: '#14212B', toastText: '#FFFFFF', toastAktion: petrol[3], abdunkeln: 'rgba(20,33,43,0.40)',
  schattenTafel: '0 1px 2px rgba(20,33,43,.06), 0 8px 24px rgba(20,33,43,.08)',
  schattenSchwebend: '0 12px 32px rgba(20,33,43,.16), 0 2px 6px rgba(20,33,43,.08)',
  kurve: 'cubic-bezier(0.2, 0, 0, 1)', dauerKlein: 120, dauerMittel: 200, dauerGross: 280, dauerErfolg: 400,
  ladeAnzeigeAbMs: 300, abbrechenAbMs: 10_000,
  kopfzeile: 56, seitenleiste: 248, dock: 88, menuepunkt: 32, tabellenzeile: 44, anrufFenster: 400, handyLeiste: 64,
} as const;

/** Größenfaktor für die ganze Oberfläche (Mantine-scale), auch Beamer-tauglich. Wert = design/tokens.json → dichte.skalierung. */
export const SKALIERUNG = 1.1;

/** Badge-Größen (Schrift, Höhe, Innenabstand links/rechts in px vor der Skalierung). */
const BADGE_GROESSEN = {
  xs: { fz: 11, hoehe: 20, px: 6 }, sm: { fz: 12, hoehe: 22, px: 8 }, md: { fz: 13, hoehe: 24, px: 9 },
  lg: { fz: 15, hoehe: 28, px: 11 }, xl: { fz: 17, hoehe: 34, px: 14 },
} as const;

const schrift = "'IBM Plex Sans', 'Segoe UI', sans-serif";

export const theme = createTheme({
  primaryColor: 'petrol',
  primaryShade: { light: 7, dark: 3 },
  colors: { petrol, cyan: petrol, gray: neutral, green: gruen, teal: gruen, orange: bernstein, yellow: bernstein, red: rot },
  autoContrast: true,
  luminanceThreshold: 0.3,
  respectReducedMotion: true,
  focusRing: 'auto',
  fontSmoothing: true,
  cursorType: 'pointer',
  white: '#FFFFFF',
  black: tokens.text,
  // Lesbarkeit (E72): alles, was über rem() läuft (Schrift, Abstände, Feld- und Knopfhöhen), wird um 10 % größer.
  scale: SKALIERUNG,
  fontFamily: schrift,
  fontFamilyMonospace: "'IBM Plex Mono', Consolas, monospace",
  headings: {
    fontFamily: schrift,
    fontWeight: '600',
    sizes: {
      h1: { fontSize: rem(32), lineHeight: '1.15' },
      h2: { fontSize: rem(18), lineHeight: '1.3' },
      h3: { fontSize: rem(16), lineHeight: '1.4' },
      h4: { fontSize: rem(15), lineHeight: '1.4' },
      h5: { fontSize: rem(14), lineHeight: '1.4' },
      h6: { fontSize: rem(14), lineHeight: '1.4' },
    },
  },
  fontSizes: { xs: rem(13), sm: rem(14), md: rem(15), lg: rem(17), xl: rem(21) },
  lineHeights: { xs: '1.35', sm: '1.45', md: '1.5', lg: '1.5', xl: '1.4' },
  spacing: { xs: rem(4), sm: rem(8), md: rem(12), lg: rem(16), xl: rem(24) },
  radius: { xs: rem(2), sm: rem(4), md: rem(6), lg: rem(8), xl: rem(12) },
  defaultRadius: 'md',
  shadows: {
    xs: 'none',
    sm: '0 1px 0 rgba(20,33,43,.04)',
    md: '0 4px 12px rgba(20,33,43,.10)',
    lg: tokens.schattenSchwebend,
    xl: '0 20px 48px rgba(20,33,43,.20)',
  },
  other: tokens,
  components: {
    AppShell: AppShell.extend({
      styles: {
        // E79 „Lagekarte“: Kopfzeile und Dock schweben auf dem Geländeton, keine Trennlinien
        header: { borderBottom: 0, backgroundColor: 'var(--ep-hintergrund)' },
        navbar: { borderRight: 0, backgroundColor: 'transparent' },
        aside: { borderLeft: `${rem(1)} solid var(--ep-linie)`, boxShadow: tokens.schattenSchwebend },
        main: {
          backgroundColor: 'var(--ep-hintergrund)',
        },
      },
    }),
    Badge: Badge.extend({
      defaultProps: { variant: 'light', radius: 'sm', size: 'md' },
      // Mantine-Badges sind sehr klein (9–11 px): eigene, lesbare Größen (E72)
      vars: (_theme, props) => {
        const g = BADGE_GROESSEN[(props.size as keyof typeof BADGE_GROESSEN) ?? 'md'];
        return g ? { root: { '--badge-fz': rem(g.fz), '--badge-height': rem(g.hoehe), '--badge-padding-x': rem(g.px) } } : { root: {} };
      },
      // Breite nach Inhalt (nie „IN PROJE…“), keine Versalien
      styles: { root: { width: 'max-content', maxWidth: 'none', textTransform: 'none', letterSpacing: 0, fontWeight: 500 } },
    }),
    Button: Button.extend({
      defaultProps: { radius: 'md' },
      vars: (_theme, props) => ({
        root: props.variant === 'default' ? { '--button-bd': `${rem(1)} solid var(--ep-linie-stark)` } : {},
      }),
    }),
    // E79: Karten sind schwebende Tafeln (kein Rand, weicher Schatten, Radius 16)
    Card: Card.extend({ defaultProps: { withBorder: false, radius: rem(16), padding: 'lg' }, styles: { root: { boxShadow: tokens.schattenTafel, border: 0 } } }),
    Paper: Paper.extend({ defaultProps: { radius: 'md' } }),
    Checkbox: Checkbox.extend({ defaultProps: { radius: 'sm' } }),
    SegmentedControl: SegmentedControl.extend({ defaultProps: { radius: 'md' } }),
    Table: Table.extend({
      defaultProps: { verticalSpacing: 'sm', horizontalSpacing: 'md', highlightOnHover: true, stickyHeader: true },
      styles: {
        table: { fontVariantNumeric: 'tabular-nums' },
        th: { fontSize: rem(13), fontWeight: 500, color: 'var(--ep-nebentext)', backgroundColor: 'var(--ep-flaeche2)' },
        td: { height: rem(tokens.tabellenzeile) },
      },
    }),
    Tabs: Tabs.extend({ styles: { tab: { fontWeight: 500 } } }),
    Modal: Modal.extend({
      defaultProps: {
        radius: 'lg', shadow: 'xl', yOffset: rem(80),
        overlayProps: { color: tokens.text, backgroundOpacity: 0.4 },
        transitionProps: { transition: 'pop', duration: tokens.dauerMittel },
      },
    }),
    Notification: Notification.extend({
      defaultProps: { radius: 'md', withBorder: false },
      styles: {
        root: { backgroundColor: tokens.toastFlaeche, boxShadow: tokens.schattenSchwebend },
        title: { color: tokens.toastText },
        description: { color: tokens.toastText },
      },
    }),
    Tooltip: Tooltip.extend({ defaultProps: { openDelay: 400 } }),
  },
});

/** CSS-Variablen: --ep-… für eigene Bausteine; Mantine-Grundfarben auf die geprüften Werte. */
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {
    '--ep-hintergrund': tokens.hintergrund,
    '--ep-flaeche': tokens.flaeche,
    '--ep-flaeche2': tokens.flaeche2,
    '--ep-flaeche3': tokens.flaeche3,
    '--ep-linie': tokens.linie,
    '--ep-linie-stark': tokens.linieStark,
    '--ep-text': tokens.text,
    '--ep-nebentext': tokens.nebentext,
    '--ep-akzent': tokens.akzent,
    '--ep-akzent-dunkel': tokens.akzentDunkel,
    '--ep-akzent-hell': tokens.akzentHell,
    '--ep-erfolg': tokens.erfolg,
    '--ep-erfolg-hell': tokens.erfolgHell,
    '--ep-warnung': tokens.warnung,
    '--ep-warnung-hell': tokens.warnungHell,
    '--ep-fehler': tokens.fehler,
    '--ep-fehler-hell': tokens.fehlerHell,
    '--ep-toast-aktion': tokens.toastAktion,
    '--ep-kurve': tokens.kurve,
    '--ep-dauer-klein': `${tokens.dauerKlein}ms`,
    '--ep-dauer-mittel': `${tokens.dauerMittel}ms`,
    '--ep-dauer-gross': `${tokens.dauerGross}ms`,
    '--ep-dauer-erfolg': `${tokens.dauerErfolg}ms`,
    '--ep-handy-leiste': rem(tokens.handyLeiste),
  },
  light: {
    '--mantine-color-body': tokens.flaeche,
    '--mantine-color-text': tokens.text,
    '--mantine-color-dimmed': tokens.nebentext,
    '--mantine-color-default-border': tokens.linie, // Kartenränder leise; Feldrahmen = gray.4 = linieStark (3,58:1)
    '--mantine-color-placeholder': neutral[5],      // 4,6:1
    '--mantine-color-anchor': tokens.akzent,
  },
  dark: {},
});
