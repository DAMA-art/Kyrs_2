import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import {
  cancelMySubscription,
  checkPromocode,
  checkoutSubscription,
  errorText,
  getActiveOffers,
  getMySubscriptions,
  getPaymentMethods,
  getTariffs,
} from '../../api';

const money = (value) => {
  const amount = Number(value || 0);
  const fraction = Number.isInteger(amount) ? 0 : 2;
  return `${amount.toLocaleString('ru-RU', { minimumFractionDigits: fraction, maximumFractionDigits: 2 })} ₽`;
};

const discountText = (rule) => (
  rule.discount_type === 'percent' ? `${Number(rule.discount_value)}%` : money(rule.discount_value)
);

const discountAmount = (rule, price) => {
  if (!rule) return 0;
  const value = Number(rule.discount_value);
  const raw = rule.discount_type === 'percent' ? price * Math.min(value, 100) / 100 : value;
  return Math.min(price, Math.max(0, Math.round(raw * 100) / 100));
};

const digits = (value) => String(value || '').replace(/\D/g, '');

const formatCard = (value) => digits(value).slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ').trim();

const formatExpiry = (value) => {
  const raw = digits(value).slice(0, 4);
  return raw.length <= 2 ? raw : `${raw.slice(0, 2)}/${raw.slice(2)}`;
};

const formatPhone = (value) => {
  let raw = digits(value);
  if (raw.startsWith('8')) raw = `7${raw.slice(1)}`;
  if (raw && !raw.startsWith('7')) raw = `7${raw}`;
  raw = raw.slice(0, 11);
  const rest = raw.slice(1);
  let out = raw ? '+7' : '';
  if (rest.length) out += ` (${rest.slice(0, 3)}`;
  if (rest.length >= 3) out += ')';
  if (rest.length > 3) out += ` ${rest.slice(3, 6)}`;
  if (rest.length > 6) out += `-${rest.slice(6, 8)}`;
  if (rest.length > 8) out += `-${rest.slice(8, 10)}`;
  return out;
};

const luhnOk = (value) => {
  const raw = digits(value);
  if (raw.length !== 16) return false;
  let sum = 0;
  let alt = false;
  for (let i = raw.length - 1; i >= 0; i -= 1) {
    let n = Number(raw[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
};

const expiryOk = (value) => {
  const match = /^(\d{2})\/(\d{2})$/.exec(value);
  if (!match) return false;
  const month = Number(match[1]);
  if (month < 1 || month > 12) return false;
  const end = new Date(2000 + Number(match[2]), month, 0, 23, 59, 59);
  return end >= new Date();
};

const holderOk = (value) => {
  const name = String(value || '').trim();
  return /^[A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё .'-]{1,40}$/.test(name) && name.includes(' ');
};

const EMPTY_CARD = { number: '', expiry: '', cvc: '', holder: '' };

export default function Subscription() {
  const [rows, setRows] = useState([]);
  const [plans, setPlans] = useState([]);
  const [methods, setMethods] = useState([]);
  const [offers, setOffers] = useState([]);
  const [methodId, setMethodId] = useState('');
  const [promocode, setPromocode] = useState('');
  const [promoRule, setPromoRule] = useState(null);
  const [promotionId, setPromotionId] = useState('');
  const [promoNote, setPromoNote] = useState('');
  const [draft, setDraft] = useState(null);
  const [card, setCard] = useState(EMPTY_CARD);
  const [phone, setPhone] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    return Promise.all([
      getMySubscriptions(),
      getTariffs(),
      getPaymentMethods(),
      getActiveOffers(),
    ])
      .then(([subs, tariffs, methodRes, offerRes]) => {
        const nextMethods = methodRes.data.data || [];
        setRows(subs.data.data || []);
        setPlans((tariffs.data.data || []).filter((plan) => plan.is_active !== false));
        setMethods(nextMethods);
        setOffers(offerRes.data.data || []);
        setMethodId((current) => current || (nextMethods[0] ? String(nextMethods[0].method_id) : ''));
      })
      .catch((err) => setError(errorText(err, 'Не удалось загрузить подписку')))
      .finally(() => { if (!silent) setLoading(false); });
  };

  useEffect(() => {
    load();
  }, []);

  const current = rows.find((row) => (
    (row.status_code === 'active' || row.status_code === 'trial')
    && (!row.end_date || !dayjs(row.end_date).endOf('day').isBefore(dayjs()))
  )) || null;

  const applyCode = async () => {
    setPromoNote('');
    setError('');
    if (!promocode.trim()) return;
    try {
      const res = await checkPromocode(promocode.trim());
      const rule = res.data.data;
      setPromoRule(rule);
      setPromotionId('');
      setPromoNote(`Промокод принят: скидка ${discountText(rule)}`);
    } catch (err) {
      setPromoRule(null);
      setPromoNote('');
      setError(errorText(err, 'Промокод не подошёл'));
    }
  };

  const selectedMethod = methods.find((method) => String(method.method_id) === String(methodId)) || null;
  const sbp = /сбп/i.test(selectedMethod?.method_name || '');
  const offer = offers.find((item) => String(item.promotion_id) === String(promotionId)) || null;
  const rule = promoRule || offer;
  const price = Number(draft?.price || 0);
  const discount = discountAmount(rule, price);
  const amount = Math.round((price - discount) * 100) / 100;

  const openCheckout = (plan) => {
    setDraft(plan);
    setReceipt(null);
    setFieldErrors({});
    setError('');
    setNotice('');
  };

  const closeCheckout = () => {
    if (busy) return;
    setDraft(null);
    setReceipt(null);
    setCard(EMPTY_CARD);
    setPhone('');
    setFieldErrors({});
  };

  const validatePayment = () => {
    const next = {};
    if (sbp) {
      if (digits(phone).length !== 11) next.phone = 'Введите телефон для СБП в формате +7';
    } else {
      if (!luhnOk(card.number)) next.number = 'Проверьте номер карты: нужно 16 цифр';
      if (!expiryOk(card.expiry)) next.expiry = 'Укажите срок в формате ММ/ГГ, карта не должна быть просрочена';
      if (!/^\d{3}$/.test(card.cvc)) next.cvc = 'Код на обороте — три цифры';
      if (!holderOk(card.holder)) next.holder = 'Укажите имя и фамилию, как на карте';
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const subscribe = async (event) => {
    event.preventDefault();
    if (!draft || !validatePayment()) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await checkoutSubscription({
        planId: draft.plan_id,
        methodId: Number(methodId),
        promocode: promocode.trim(),
        promotionId: promocode.trim() ? null : (promotionId ? Number(promotionId) : null),
      });
      setReceipt(res.data.data);
      setNotice(res.data.message);
      setPromocode('');
      setPromoRule(null);
      setPromoNote('');
      setPromotionId('');
      setCard(EMPTY_CARD);
      setPhone('');
      await load({ silent: true });
    } catch (err) {
      setError(errorText(err, 'Не удалось провести оплату'));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!current) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await cancelMySubscription(current.subscription_id);
      setNotice('Подписка отменена. Доступ сохранится до конца оплаченного периода, автопродление выключено');
      await load();
    } catch (err) {
      setError(errorText(err, 'Не удалось отменить подписку'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h2>Подписка</h2>
      <p className="muted">Выберите тариф — откроется форма оплаты. Промокод и специальное предложение уменьшают сумму перед списанием.</p>
      {loading ? <p className="muted">Загрузка…</p> : null}
      {error && !draft ? <p className="error-text">{error}</p> : null}
      {notice && !draft ? <p className="ok-text">{notice}</p> : null}
      <div className="status-card">
        <div>
          <p className="eyebrow">Сейчас</p>
          <h3>{current ? current.plan_name : 'Подписка не активна'}</h3>
          <p className="muted">
            {current
              ? `${Number(current.price).toLocaleString('ru-RU')} ₽ · до ${current.end_date ? dayjs(current.end_date).format('DD.MM.YYYY') : '—'}`
              : 'Выберите тариф ниже'}
          </p>
        </div>
        {current ? <button type="button" className="ghost-btn" disabled={busy} onClick={cancel}>Отменить</button> : null}
      </div>

      <h3>Тарифы</h3>
      <div className="plan-grid">
        {plans.map((plan) => {
          const mine = current?.plan_id === plan.plan_id;
          return (
            <article key={plan.plan_id} className={mine ? 'plan-card plan-current' : 'plan-card'}>
              <h4>{plan.plan_name}</h4>
              <p className="plan-price">{money(plan.price)}</p>
              <p className="muted">{plan.duration_days} дней</p>
              <p>{plan.description || 'Доступ к каталогу на срок тарифа.'}</p>
              <button type="button" className="gold-btn" disabled={busy} onClick={() => openCheckout(plan)}>
                {mine ? 'Продлить' : 'Оформить'}
              </button>
            </article>
          );
        })}
      </div>

      <h3>История</h3>
      {rows.length === 0 && !loading ? <p className="muted">Подписок ещё не было.</p> : null}
      <div className="plain-list">
        {rows.map((row) => (
          <div key={row.subscription_id} className="plain-row">
            <div>
              <strong>{row.plan_name}</strong>
              <p className="muted">
                {row.start_date ? dayjs(row.start_date).format('DD.MM.YYYY') : '—'}
                {' — '}
                {row.end_date ? dayjs(row.end_date).format('DD.MM.YYYY') : '—'}
              </p>
            </div>
            <div className="row-side">
              <span className="chip">{row.status_name}</span>
              <span>{money(row.price)}</span>
            </div>
          </div>
        ))}
      </div>

      {draft ? (
        <div className="pay-overlay" onClick={closeCheckout}>
          <form className="pay-sheet" onClick={(event) => event.stopPropagation()} onSubmit={subscribe}>
            {receipt ? (
              <div className="pay-receipt">
                <p className="eyebrow">Оплата прошла</p>
                <h3>{notice}</h3>
                <div className="pay-summary">
                  <div><span>Тариф</span><strong>{draft.plan_name}</strong></div>
                  <div><span>Списано</span><strong>{money(receipt.amount)}</strong></div>
                  {Number(receipt.discount) > 0 ? <div><span>Скидка</span><strong>{money(receipt.discount)}</strong></div> : null}
                  <div><span>Доступ до</span><strong>{receipt.endDate ? dayjs(receipt.endDate).format('DD.MM.YYYY') : '—'}</strong></div>
                  <div><span>Платёж</span><strong>№ {receipt.paymentId}</strong></div>
                </div>
                <button type="button" className="gold-btn" onClick={closeCheckout}>Готово</button>
              </div>
            ) : (
              <>
                <div className="pay-head">
                  <div>
                    <p className="eyebrow">{current?.plan_id === draft.plan_id ? 'Продление' : 'Оформление'}</p>
                    <h3>{draft.plan_name}</h3>
                  </div>
                  <button type="button" className="ghost-btn" onClick={closeCheckout}>Закрыть</button>
                </div>
                <p className="muted">{draft.duration_days} дней · {draft.description || 'Доступ к каталогу на срок тарифа.'}</p>

                <div className="pay-fields">
                  <label>
                    Промокод
                    <span className="code-row">
                      <input
                        value={promocode}
                        onChange={(event) => {
                          setPromocode(event.target.value);
                          setPromoRule(null);
                          setPromoNote('');
                        }}
                        placeholder="Код скидки"
                      />
                      <button type="button" className="ghost-btn" onClick={applyCode}>Проверить</button>
                    </span>
                  </label>
                  <label>
                    Специальное предложение
                    <select
                      value={promotionId}
                      onChange={(event) => {
                        setPromotionId(event.target.value);
                        setPromocode('');
                        setPromoRule(null);
                        setPromoNote('');
                      }}
                    >
                      <option value="">Без предложения</option>
                      {offers.map((item) => (
                        <option key={item.promotion_id} value={item.promotion_id}>
                          {item.title} · {discountText(item)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {promoNote ? <p className="ok-text">{promoNote}</p> : null}

                <div className="pay-summary">
                  <div><span>Тариф</span><span>{money(price)}</span></div>
                  <div><span>Скидка</span><span>{discount > 0 ? `− ${money(discount)}` : '0 ₽'}</span></div>
                  <div className="pay-total"><span>К оплате</span><span>{money(amount)}</span></div>
                </div>

                <div className="pay-methods" role="group" aria-label="Способ оплаты">
                  {methods.map((method) => (
                    <button
                      key={method.method_id}
                      type="button"
                      className={String(method.method_id) === String(methodId) ? 'active' : ''}
                      onClick={() => { setMethodId(String(method.method_id)); setFieldErrors({}); }}
                    >
                      {method.method_name}
                    </button>
                  ))}
                </div>

                {sbp ? (
                  <div className="pay-fields">
                    <label>
                      Телефон для СБП
                      <input
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder="+7 (900) 000-00-00"
                        value={phone}
                        onChange={(event) => setPhone(formatPhone(event.target.value))}
                      />
                      {fieldErrors.phone ? <span className="field-error">{fieldErrors.phone}</span> : null}
                    </label>
                    <p className="muted">Перевод через СБП на {money(amount)} будет привязан к этому номеру.</p>
                  </div>
                ) : (
                  <>
                    <div className="pay-card-face" aria-hidden="true">
                      <span>Онлайн HD</span>
                      <strong>{card.number || '•••• •••• •••• ••••'}</strong>
                      <div>
                        <span>{card.holder.trim() || 'ИМЯ ФАМИЛИЯ'}</span>
                        <span>{card.expiry || 'ММ/ГГ'}</span>
                      </div>
                    </div>
                    <div className="pay-fields">
                      <label>
                        Номер карты
                        <input
                          inputMode="numeric"
                          autoComplete="cc-number"
                          placeholder="0000 0000 0000 0000"
                          value={card.number}
                          onChange={(event) => setCard((prev) => ({ ...prev, number: formatCard(event.target.value) }))}
                        />
                        {fieldErrors.number ? <span className="field-error">{fieldErrors.number}</span> : null}
                      </label>
                      <div className="pay-row">
                        <label>
                          Срок
                          <input
                            inputMode="numeric"
                            autoComplete="cc-exp"
                            placeholder="ММ/ГГ"
                            value={card.expiry}
                            onChange={(event) => setCard((prev) => ({ ...prev, expiry: formatExpiry(event.target.value) }))}
                          />
                          {fieldErrors.expiry ? <span className="field-error">{fieldErrors.expiry}</span> : null}
                        </label>
                        <label>
                          Код
                          <input
                            inputMode="numeric"
                            autoComplete="cc-csc"
                            placeholder="000"
                            maxLength={3}
                            value={card.cvc}
                            onChange={(event) => setCard((prev) => ({ ...prev, cvc: digits(event.target.value).slice(0, 3) }))}
                          />
                          {fieldErrors.cvc ? <span className="field-error">{fieldErrors.cvc}</span> : null}
                        </label>
                      </div>
                      <label>
                        Имя на карте
                        <input
                          autoComplete="cc-name"
                          placeholder="IVAN IVANOV"
                          value={card.holder}
                          onChange={(event) => setCard((prev) => ({ ...prev, holder: event.target.value.toUpperCase() }))}
                        />
                        {fieldErrors.holder ? <span className="field-error">{fieldErrors.holder}</span> : null}
                      </label>
                    </div>
                  </>
                )}

                {error ? <p className="error-text">{error}</p> : null}
                <p className="muted">
                  {sbp
                    ? 'Телефон проверяется здесь и не сохраняется. В базе остаётся только способ оплаты и сумма.'
                    : 'Номер карты и код проверяются здесь и не сохраняются. В базе остаётся только способ оплаты и сумма.'}
                </p>
                <div className="pay-actions">
                  <button type="submit" className="gold-btn" disabled={busy || !methodId}>
                    {busy ? 'Проводим оплату…' : `Оплатить ${money(amount)}`}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      ) : null}
    </div>
  );
}
