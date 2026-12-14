import { useState } from 'react';
import { matchSkills } from '../../utils/matchSkills';
import Textbox from '../textbox/textbox';
import styles from './app.module.css';

export default function App() {
    const [text, setText] = useState('');

    function handleAnalyze() {
        const matches = matchSkills(text);
        console.log(matches);
    }

    return (
        <div className={styles.app}>
            <h1>Relve App</h1>
            <Textbox value={text} onChange={setText} />
            <button onClick={handleAnalyze}>Analyze</button>
        </div>
    )
}
