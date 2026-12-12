import { createContext, useCallback, useState } from 'react';
import Toast from './Toast';

export const ToastContext = createContext(() => {});

export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <Toast toasts={toasts} />
    </ToastContext.Provider>
  );
}
