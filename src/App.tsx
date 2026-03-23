import { useState, useEffect, useRef } from 'react';
import bridge from '@vkontakte/vk-bridge';
import { ConfigProvider, AppRoot, SplitLayout, SplitCol, View, Panel, PanelHeader, Button, Div, Text, Input, Card } from '@vkontakte/vkui';
import '@vkontakte/vkui/dist/vkui.css';

const WHEEL_COLORS = ['#FF6B35','#FF8C42','#FFD23F','#7CB342','#26A69A','#42A5F5','#5C6BC0','#AB47BC','#EC407A','#EF5350','#8D6E63','#78909C'];

const CATEGORIES = {
  food: ['Пицца', 'Бургер', 'Суши', 'Шаурма', 'Плов', 'Борщ', 'Тирамису', 'Пельмени'],
  movies: ['Бойцовский клуб', 'Начало', 'Интерстеллар', 'Побег из Шоушенка', 'Криминальное чтиво', 'Матрица'],
  places: ['Парк', 'Кино', 'Бар', 'Кофейня', 'Музей', 'Боулинг', 'Квест', 'Аквапарк'],
  gifts: ['Книга', 'Наушники', 'Парфюм', 'Цветы', 'Сертификат', 'Торт', 'Игрушка'],
};

function App() {
  const [view, setView] = useState<'home' | 'wheel' | 'result'>('home');
  const [variants, setVariants] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [winner, setWinner] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [scheme, setScheme] = useState<'light'|'dark'>('light');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    bridge.send('VKWebAppInit');
    bridge.subscribe((e) => { if (e.detail.type === 'VKWebAppUpdateConfig') setScheme(e.detail.data?.scheme === 'space_gray' ? 'dark' : 'light'); });
  }, []);

  useEffect(() => { if (view === 'wheel') drawWheel(); }, [variants, view]);

  const drawWheel = () => {
    const canvas = canvasRef.current;
    if (!canvas || variants.length < 2) return;
    const ctx = canvas.getContext('2d')!;
    const w = canvas.width, h = canvas.height;
    const cx = w/2, cy = h/2, r = Math.min(w,h)/2 - 10;
    const slice = (2 * Math.PI) / variants.length;
    
    ctx.clearRect(0, 0, w, h);
    variants.forEach((v, i) => {
      const start = slice * i - Math.PI/2;
      const end = start + slice;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length];
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
      
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + slice/2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(v.length > 8 ? v.slice(0,8)+'…' : v, r-15, 4);
      ctx.restore();
    });
    
    // Pointer
    ctx.beginPath();
    ctx.moveTo(cx, 5);
    ctx.lineTo(cx-10, -15);
    ctx.lineTo(cx+10, -15);
    ctx.closePath();
    ctx.fillStyle = '#333';
    ctx.fill();
  };

  const addVariant = () => {
    if (!input.trim() || variants.length >= 12) return;
    if (variants.includes(input.trim())) { setInput(''); return; }
    setVariants([...variants, input.trim()]);
    setInput('');
  };

  const generateAI = async () => {
    setAiLoading(true);
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer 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',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.0-flash-thinking-exp-01-21',
          messages: [{ role: 'user', content: `Предложи 4 случайных варианта для колеса решений (еда, развлечения или активности). Ответ - только список, без номеров, каждый с новой строки.` }],
        }),
      });
      const data = await res.json();
      const text = data.choices?.[0]?.message?.content || '';
      const items = text.split('\n').map((s: string) => s.replace(/^[-\d.)\s]+/, '').trim()).filter(Boolean);
      const newItems = items.slice(0, 4).filter((i: string) => !variants.includes(i) && variants.length < 12);
      setVariants([...variants, ...newItems].slice(0, 12));
    } catch {
      // fallback
      const cat = Object.values(CATEGORIES)[Math.floor(Math.random() * 4)] as string[];
      const newItems = cat.filter(i => !variants.includes(i)).slice(0, 4);
      setVariants([...variants, ...newItems].slice(0, 12));
    }
    setAiLoading(false);
  };

  const spin = () => {
    if (variants.length < 2 || spinning) return;
    setSpinning(true);
    const slice = 360 / variants.length;
    const target = Math.floor(Math.random() * variants.length);
    const extraSpins = (4 + Math.random() * 3) * 360;
    const finalRotation = target * slice + extraSpins;
    
    let start: number | null = null;
    const duration = 5000;
    const animate = (ts: number) => {
      if (!start) start = ts;
      const progress = Math.min((ts - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 4);
      setRotation(eased * finalRotation);
      if (progress < 1) requestAnimationFrame(animate);
      else {
        const norm = (finalRotation % 360 + 360) % 360;
        const winnerIdx = variants.length - 1 - Math.floor(norm / slice);
        setWinner(variants[winnerIdx % variants.length]);
        setSpinning(false);
        setView('result');
      }
    };
    requestAnimationFrame(animate);
  };

  const share = async () => {
    const text = `🎲 РешательКомпании выбрал: ${winner}!`;
    try { await bridge.send('VKWebAppShowWallPostBox', { message: text }); } catch {}
  };

  const removeVariant = (i: number) => setVariants(variants.filter((_, idx) => idx !== i));

  return (
    <ConfigProvider colorScheme={scheme}>
      <AppRoot>
        <SplitLayout>
          <SplitCol>
            <View activePanel={view}>
              <Panel id="home">
                <PanelHeader>РешательКомпании</PanelHeader>
                <Div style={{ padding: '16px' }}>
                  <Text style={{ fontSize: '56px', display: 'block', textAlign: 'center', marginBottom: '12px' }}>🎲</Text>
                  <Text style={{ fontSize: '20px', fontWeight: 'bold', textAlign: 'center', marginBottom: '4px' }}>РешательКомпании</Text>
                  <Text style={{ color: '#666', textAlign: 'center', marginBottom: '20px' }}>Крути колесо — решай споры!</Text>
                  
                  <Div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                    <Input placeholder="Вариант" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addVariant()} style={{ flex: 1 }} />
                    <Button onClick={addVariant} disabled={variants.length >= 12}>+</Button>
                  </Div>
                  
                  <Button size="l" onClick={generateAI} loading={aiLoading} style={{ marginBottom: '16px' }}>🤖 Добавить ИИ</Button>
                  
                  {variants.length > 0 && (
                    <Div style={{ marginBottom: '16px' }}>
                      {variants.map((v, i) => (
                        <Card key={i} style={{ padding: '10px 14px', marginBottom: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text>{v}</Text>
                          <Button onClick={() => removeVariant(i)} style={{ padding: '4px 8px', fontSize: '12px' }}>✕</Button>
                        </Card>
                      ))}
                    </Div>
                  )}
                  
                  <Button size="l" onClick={() => setView('wheel')} disabled={variants.length < 2} stretched>Крутить ({variants.length})</Button>
                </Div>
              </Panel>

              <Panel id="wheel">
                <PanelHeader>Крути!</PanelHeader>
                <Div style={{ padding: '16px', textAlign: 'center' }}>
                  <canvas ref={canvasRef} width={300} height={300} style={{ transform: `rotate(${rotation}deg)`, transition: spinning ? 'none' : 'transform 0.05s', margin: '20px auto', display: 'block' }} />
                  <Button size="l" onClick={spin} disabled={spinning} loading={spinning} stretched style={{ marginTop: '20px' }}>КРУТИТЬ!</Button>
                  <Button onClick={() => setView('home')} style={{ marginTop: '12px' }}>Назад</Button>
                </Div>
              </Panel>

              <Panel id="result">
                <PanelHeader>Результат!</PanelHeader>
                <Div style={{ textAlign: 'center', padding: '40px 16px' }}>
                  <Text style={{ fontSize: '48px', display: 'block', marginBottom: '16px' }}>🎉</Text>
                  <Text style={{ fontSize: '28px', fontWeight: 'bold', color: '#5181B8', marginBottom: '8px' }}>{winner}</Text>
                  <Text style={{ color: '#666', marginBottom: '24px' }}>РешательКомпании решил за вас!</Text>
                  <Button size="l" onClick={share} style={{ marginBottom: '12px' }}>Поделиться</Button>
                  <br /><Button onClick={() => { setWinner(''); setVariants([]); setRotation(0); setView('home'); }}>Заново</Button>
                </Div>
              </Panel>
            </View>
          </SplitCol>
        </SplitLayout>
      </AppRoot>
    </ConfigProvider>
  );
}
export default App;
