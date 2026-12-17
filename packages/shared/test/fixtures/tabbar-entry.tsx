import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { TabBar } from '../../src/ui/components/TabBar.tsx';
const tabs = ['A', 'B', 'C', 'D'].map((k) => ({ key: k, label: k, icon: () => null }));
function App() {
  const [active, setActive] = useState('A');
  (window as any).__active = active;
  return h(TabBar as any, { tabs, active, onChange: setActive, swipe: true });
}
createRoot(document.getElementById('root')!).render(h(App));
