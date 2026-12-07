import { starteApp } from './oberflaeche/app.js';
import { erzeugeAnsicht } from './ansicht3d/ansicht.js';

// Die Oberfläche bekommt die Fabrik für die 3D-Ansicht übergeben, statt sie zu importieren.
// So läuft sie auch ohne WebGL und lässt sich ohne Browser testen (docs/ARCHITEKTUR.md, R2).
starteApp(document.querySelector('#app'), erzeugeAnsicht);
