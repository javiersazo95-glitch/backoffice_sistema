import { useState, useEffect, useCallback } from 'react';

interface ToastMessage {
  id: number;
  text: string;
  tipo?: 'exito';
}

let toastQueue: ToastMessage[] = [];
let toastId = 0;
let addToastExternal: ((text: string, tipo?: 'exito') => void) | null = null;

export function showToast(text: string, tipo?: 'exito') {
  if (addToastExternal) {
    addToastExternal(text, tipo);
  } else {
    toastQueue.push({ id: ++toastId, text, tipo });
  }
}

export default function Toast() {
  const [messages, setMessages] = useState<ToastMessage[]>([]);

  const addToast = useCallback((text: string, tipo?: 'exito') => {
    const id = ++toastId;
    setMessages((prev) => [...prev, { id, text, tipo }]);
    setTimeout(() => {
      setMessages((prev) => prev.filter((m) => m.id !== id));
    }, 3200);
  }, []);

  useEffect(() => {
    addToastExternal = addToast;
    toastQueue.forEach((m) => addToast(m.text, m.tipo));
    toastQueue = [];
    return () => {
      addToastExternal = null;
    };
  }, [addToast]);

  if (messages.length === 0) return null;

  return (
    <>
      {messages.map((m) => (
        <div key={m.id} className={`toast${m.tipo === 'exito' ? ' es-exito' : ''}`} role="status">{m.text}</div>
      ))}
    </>
  );
}
