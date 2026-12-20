import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import '@fontsource/cinzel/400.css';
import '@fontsource/cinzel/600.css';
import '@fontsource/im-fell-english/400.css';
import '@fontsource/im-fell-english/400-italic.css';
import './styles.css';
// make sure the canvas fonts are ready before the first frames
['600 20px Cinzel', '400 20px Cinzel', "20px 'IM Fell English'", "italic 20px 'IM Fell English'"].forEach(f => { try { document.fonts.load(f); } catch (e) { /* ignore */ } });
ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
