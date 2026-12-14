import styles from './textbox.module.css';

interface TextboxProps {
    value: string;
    onChange: (value: string) => void;
}

export default function Textbox({ value, onChange }: TextboxProps) {
    return (
        <textarea
            className={styles.textbox}
            value={value}
            onChange={e => onChange(e.target.value)}
        />
    );
}
