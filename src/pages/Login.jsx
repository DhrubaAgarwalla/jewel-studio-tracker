import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../lib/auth';

export default function Login() {
  const { login } = useAuth();
  const [pin, setPin] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const inputRefs = useRef([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  const handleChange = (index, value) => {
    if (value.length > 1) value = value.slice(-1);
    if (value && !/^\d$/.test(value)) return;

    const newPin = [...pin];
    newPin[index] = value;
    setPin(newPin);
    setError(false);
    setErrorMsg('');

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-submit when all 6 digits entered
    if (value && index === 5) {
      const fullPin = newPin.join('');
      if (fullPin.length === 6) {
        const result = login(fullPin);
        if (!result) {
          setError(true);
          setErrorMsg('Invalid PIN. Try again.');
          setTimeout(() => {
            setPin(['', '', '', '', '', '']);
            setError(false);
            inputRefs.current[0]?.focus();
          }, 800);
        }
      }
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !pin[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length > 0) {
      const newPin = [...pin];
      for (let i = 0; i < pasted.length; i++) {
        newPin[i] = pasted[i];
      }
      setPin(newPin);

      if (pasted.length === 6) {
        const result = login(pasted);
        if (!result) {
          setError(true);
          setErrorMsg('Invalid PIN. Try again.');
          setTimeout(() => {
            setPin(['', '', '', '', '', '']);
            setError(false);
            inputRefs.current[0]?.focus();
          }, 800);
        }
      } else {
        inputRefs.current[Math.min(pasted.length, 5)]?.focus();
      }
    }
  };

  return (
    <div className="login-page">
      <div className={`login-card ${error ? 'pin-error' : ''}`}>
        <div className="logo-icon">💎</div>
        <h1>Studio Tracker</h1>
        <p className="subtitle">Enter your 6-digit PIN to continue</p>

        <div className="pin-input-group">
          {pin.map((digit, i) => (
            <input
              key={i}
              ref={el => inputRefs.current[i] = el}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={e => handleChange(i, e.target.value)}
              onKeyDown={e => handleKeyDown(i, e)}
              onPaste={i === 0 ? handlePaste : undefined}
              autoComplete="off"
            />
          ))}
        </div>

        {errorMsg && <p className="login-error-msg">{errorMsg}</p>}
      </div>
    </div>
  );
}
