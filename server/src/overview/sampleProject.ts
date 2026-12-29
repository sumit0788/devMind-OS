import { CommitHistory } from './types.js';

/**
 * A small bookshop shown to people who have not connected a project yet. It goes through the same analysis as a
 * real project, so its overview is computed and not written by hand. It has a few flaws on purpose.
 */
export const SAMPLE_NAME = 'bookshop';

export const SAMPLE_FILES: Record<string, string> = {
  'README.md': `# Bookshop

A small online bookshop. Customers browse books, fill a cart and place orders.

Start the API with \`npm run server\` and the website with \`npm run dev\`.
`,
  'package.json': `{
  "name": "bookshop",
  "private": true,
  "scripts": { "dev": "vite", "server": "tsx server/index.ts", "test": "vitest" },
  "dependencies": {
    "@prisma/client": "^5.14.0",
    "express": "^4.19.2",
    "jsonwebtoken": "^9.0.2",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.23.1"
  },
  "devDependencies": { "typescript": "^5.4.5", "vite": "^5.2.11", "vitest": "^1.6.0" }
}
`,
  'index.html': `<!doctype html>
<html lang="en">
  <head><title>Bookshop</title></head>
  <body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
`,
  'prisma/schema.prisma': `datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id       String  @id @default(uuid())
  email    String  @unique
  password String
  orders   Order[]
}

model Book {
  id     String      @id @default(uuid())
  title  String
  author String
  price  Int
  stock  Int
  items  OrderItem[]
}

model Order {
  id        String      @id @default(uuid())
  userId    String
  total     Int
  status    String      @default("paid")
  createdAt DateTime    @default(now())
  user      User        @relation(fields: [userId], references: [id])
  items     OrderItem[]
}

model OrderItem {
  id       String @id @default(uuid())
  orderId  String
  bookId   String
  quantity Int
  order    Order  @relation(fields: [orderId], references: [id])
  book     Book   @relation(fields: [bookId], references: [id])
}
`,
  'server/index.ts': `import express from 'express';
import { authRoutes } from './routes/authRoutes';
import { bookRoutes } from './routes/bookRoutes';
import { orderRoutes } from './routes/orderRoutes';
import { config } from './config';

const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/orders', orderRoutes);

app.listen(config.port, () => console.log('Bookshop API is ready'));
`,
  'server/config.ts': `export const config = {
  port: Number(process.env.PORT || 4000),
  jwtSecret: process.env.JWT_SECRET || 'bookshop-key-2024',
  freeDeliveryFrom: 5000,
  deliveryPrice: 490,
};
`,
  'server/db.ts': `import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();
`,
  'server/middleware/requireAuth.ts': `import jwt from 'jsonwebtoken';
import { config } from '../config';

export function requireAuth(req: any, res: any, next: any) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ message: 'Sign in first' });
  try {
    req.user = jwt.verify(token, config.jwtSecret);
    next();
  } catch {
    res.status(401).json({ message: 'Your session has expired' });
  }
}
`,
  'server/routes/authRoutes.ts': `import { Router } from 'express';
import { login, register } from '../controllers/authController';

export const authRoutes = Router();
authRoutes.post('/login', login);
authRoutes.post('/register', register);
`,
  'server/routes/bookRoutes.ts': `import { Router } from 'express';
import { getBook, listBooks, restock } from '../controllers/bookController';

export const bookRoutes = Router();
bookRoutes.get('/', listBooks);
bookRoutes.get('/:id', getBook);
bookRoutes.post('/:id/restock', restock);
`,
  'server/routes/orderRoutes.ts': `import { Router } from 'express';
import { createOrder, listOrders } from '../controllers/orderController';
import { requireAuth } from '../middleware/requireAuth';

export const orderRoutes = Router();
orderRoutes.get('/', requireAuth, listOrders);
orderRoutes.post('/', requireAuth, createOrder);
`,
  'server/controllers/authController.ts': `import { createAccount, signIn } from '../services/authService';

export async function login(req: any, res: any) {
  const token = await signIn(req.body.email, req.body.password);
  if (!token) return res.status(401).json({ message: 'Wrong email or password' });
  res.json({ token });
}

export async function register(req: any, res: any) {
  const token = await createAccount(req.body.email, req.body.password);
  res.status(201).json({ token });
}
`,
  'server/controllers/bookController.ts': `import { addCopies, findBook, findBooks } from '../services/bookService';

export async function listBooks(req: any, res: any) {
  const books = await findBooks(req.query.search);
  res.json({ books });
}

export async function getBook(req: any, res: any) {
  const book = await findBook(req.params.id);
  if (!book) return res.status(404).json({ message: 'Book not found' });
  res.json({ book });
}

export async function restock(req: any, res: any) {
  const book = await addCopies(req.params.id, req.body.copies);
  res.json({ book });
}
`,
  'server/controllers/orderController.ts': `import { findOrders, placeOrder } from '../services/orderService';

export async function listOrders(req: any, res: any) {
  const orders = await findOrders(req.user.id);
  res.json({ orders });
}

export async function createOrder(req: any, res: any) {
  const order = await placeOrder(req.user.id, req.body.items);
  res.status(201).json({ order });
}
`,
  'server/services/authService.ts': `import jwt from 'jsonwebtoken';
import { config } from '../config';
import { prisma } from '../db';
import { hashPassword, isSamePassword } from '../utils/password';

function createToken(id: string) {
  return jwt.sign({ id }, config.jwtSecret, { expiresIn: '7d' });
}

export async function signIn(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !isSamePassword(password, user.password)) return null;
  return createToken(user.id);
}

export async function createAccount(email: string, password: string) {
  const user = await prisma.user.create({ data: { email, password: hashPassword(password) } });
  return createToken(user.id);
}
`,
  'server/services/bookService.ts': `import { prisma } from '../db';

export async function findBooks(search?: string) {
  return prisma.book.findMany({
    where: search ? { title: { contains: search } } : undefined,
    orderBy: { title: 'asc' },
  });
}

export async function findBook(id: string) {
  return prisma.book.findUnique({ where: { id } });
}

export async function addCopies(id: string, copies: number) {
  return prisma.book.update({ where: { id }, data: { stock: { increment: copies } } });
}
`,
  'server/services/orderService.ts': `import { prisma } from '../db';
import { orderTotal } from './priceService';
import { reserveStock } from './stockService';
import { sendReceipt } from './emailService';

export interface CartItem {
  bookId: string;
  price: number;
  quantity: number;
}

export async function findOrders(userId: string) {
  return prisma.order.findMany({ where: { userId }, include: { items: true }, orderBy: { createdAt: 'desc' } });
}

export async function placeOrder(userId: string, items: CartItem[]) {
  await reserveStock(items);
  const order = await prisma.order.create({
    data: {
      userId,
      total: orderTotal(items),
      items: { create: items.map(({ bookId, quantity }) => ({ bookId, quantity })) },
    },
  });
  await sendReceipt(userId, order.total);
  return order;
}

export async function cancelOrder(orderId: string) {
  return prisma.order.update({ where: { id: orderId }, data: { status: 'cancelled' } });
}
`,
  'server/services/stockService.ts': `import { prisma } from '../db';
import { cancelOrder } from './orderService';

export async function reserveStock(items: { bookId: string; quantity: number }[]) {
  for (const item of items) {
    const book = await prisma.book.findUnique({ where: { id: item.bookId } });
    if (!book || book.stock < item.quantity) throw new Error('Not enough copies in stock');
    await prisma.book.update({ where: { id: item.bookId }, data: { stock: book.stock - item.quantity } });
  }
}

export async function returnToStock(orderId: string, items: { bookId: string; quantity: number }[]) {
  for (const item of items) {
    await prisma.book.update({ where: { id: item.bookId }, data: { stock: { increment: item.quantity } } });
  }
  await cancelOrder(orderId);
}
`,
  'server/services/priceService.ts': `import { config } from '../config';

export function subtotal(items: { price: number; quantity: number }[]) {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

export function deliveryPrice(amount: number) {
  return amount >= config.freeDeliveryFrom ? 0 : config.deliveryPrice;
}

export function orderTotal(items: { price: number; quantity: number }[]) {
  const amount = subtotal(items);
  return amount + deliveryPrice(amount);
}
`,
  'server/services/emailService.ts': `export async function sendReceipt(userId: string, total: number) {
  console.log('Receipt sent', { userId, total });
}
`,
  'server/utils/password.ts': `import { createHash } from 'crypto';

export function hashPassword(password: string) {
  return createHash('sha256').update(password).digest('hex');
}

export function isSamePassword(password: string, hash: string) {
  return hashPassword(password) === hash;
}
`,
  'server/utils/exportOrders.ts': `export function ordersToCsv(orders: { id: string; total: number; createdAt: Date }[]) {
  const rows = orders.map((order) => [order.id, order.total, order.createdAt.toISOString()].join(','));
  return ['id,total,created', ...rows].join('\\n');
}
`,
  'server/__tests__/priceService.test.ts': `import { describe, expect, it } from 'vitest';
import { deliveryPrice, orderTotal } from '../services/priceService';

describe('prices', () => {
  it('adds delivery to small orders', () => {
    expect(orderTotal([{ price: 1200, quantity: 2 }])).toBe(2890);
  });

  it('delivers large orders for free', () => {
    expect(deliveryPrice(5000)).toBe(0);
  });
});
`,
  'server/__tests__/password.test.ts': `import { expect, it } from 'vitest';
import { hashPassword, isSamePassword } from '../utils/password';

it('recognises the same password', () => {
  expect(isSamePassword('reading', hashPassword('reading'))).toBe(true);
});
`,
  'src/main.tsx': `import { createRoot } from 'react-dom/client';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<App />);
`,
  'src/App.tsx': `import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { CartProvider } from './context/CartContext';
import { BookPage } from './pages/BookPage';
import { BooksPage } from './pages/BooksPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { LoginPage } from './pages/LoginPage';
import { OrdersPage } from './pages/OrdersPage';

export function App() {
  return (
    <CartProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<BooksPage />} />
          <Route path="/books/:id" element={<BookPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </BrowserRouter>
    </CartProvider>
  );
}
`,
  'src/api/client.ts': `const headers = () => ({
  'Content-Type': 'application/json',
  Authorization: 'Bearer ' + localStorage.getItem('session'),
});

export async function fetchBooks() {
  const response = await fetch('/api/books');
  return (await response.json()).books;
}

export async function fetchBook(id: string) {
  const response = await fetch(\`/api/books/\${id}\`);
  return (await response.json()).book;
}

export async function fetchOrders() {
  const response = await fetch('/api/orders', { headers: headers() });
  return (await response.json()).orders;
}

export async function sendOrder(items: { bookId: string; price: number; quantity: number }[]) {
  const response = await fetch('/api/orders', { method: 'POST', headers: headers(), body: JSON.stringify({ items }) });
  if (!response.ok) throw new Error('The order was not placed');
  return (await response.json()).order;
}

export async function requestLogin(email: string, password: string) {
  const response = await fetch('/api/auth/login', { method: 'POST', headers: headers(), body: JSON.stringify({ email, password }) });
  return (await response.json()).token;
}
`,
  'src/context/CartContext.tsx': `import { createContext, useContext, useState } from 'react';

export interface CartLine {
  bookId: string;
  title: string;
  price: number;
  quantity: number;
}

const CartContext = createContext<any>(null);

export function CartProvider({ children }: { children: any }) {
  const [lines, setLines] = useState<CartLine[]>([]);

  const add = (line: CartLine) =>
    setLines((current) => {
      const existing = current.find((item) => item.bookId === line.bookId);
      if (!existing) return [...current, line];
      return current.map((item) => (item === existing ? { ...item, quantity: item.quantity + 1 } : item));
    });
  const clear = () => setLines([]);

  return <CartContext.Provider value={{ lines, add, clear }}>{children}</CartContext.Provider>;
}

export function useCart() {
  return useContext(CartContext);
}
`,
  'src/components/Button.tsx': `export function Button({ children, onClick, disabled }: { children: any; onClick?: () => void; disabled?: boolean }) {
  return (
    <button className="button" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}
`,
  'src/components/Price.tsx': `export function Price({ amount }: { amount: number }) {
  return <span className="price">{(amount / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })}</span>;
}
`,
  'src/components/BookCard.tsx': `import { useCart } from '../context/CartContext';
import { Button } from './Button';
import { Price } from './Price';

export function BookCard({ book }: { book: any }) {
  const { add } = useCart();
  return (
    <article className="book">
      <h2>{book.title}</h2>
      <p>{book.author}</p>
      <Price amount={book.price} />
      <Button onClick={() => add({ bookId: book.id, title: book.title, price: book.price, quantity: 1 })}>Add to cart</Button>
    </article>
  );
}
`,
  'src/components/CartSummary.tsx': `import { useCart } from '../context/CartContext';
import { Price } from './Price';

export function CartSummary() {
  const { lines } = useCart();
  const total = lines.reduce((sum: number, line: any) => sum + line.price * line.quantity, 0);
  return (
    <aside>
      <p>{lines.length} books in your cart</p>
      <Price amount={total} />
    </aside>
  );
}
`,
  'src/pages/BooksPage.tsx': `import { useEffect, useState } from 'react';
import { fetchBooks } from '../api/client';
import { BookCard } from '../components/BookCard';
import { CartSummary } from '../components/CartSummary';

export function BooksPage() {
  const [books, setBooks] = useState<any[]>([]);
  useEffect(() => {
    fetchBooks().then(setBooks);
  }, []);
  return (
    <main>
      <h1>Books</h1>
      <CartSummary />
      {books.map((book) => (
        <BookCard key={book.id} book={book} />
      ))}
    </main>
  );
}
`,
  'src/pages/BookPage.tsx': `import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { fetchBook } from '../api/client';
import { BookCard } from '../components/BookCard';

export function BookPage() {
  const { id } = useParams();
  const [book, setBook] = useState<any>(null);
  useEffect(() => {
    fetchBook(id!).then(setBook);
  }, [id]);
  return <main>{book ? <BookCard book={book} /> : <p>Loading</p>}</main>;
}
`,
  'src/pages/CheckoutPage.tsx': `import { useState } from 'react';
import { sendOrder } from '../api/client';
import { Button } from '../components/Button';
import { CartSummary } from '../components/CartSummary';
import { useCart } from '../context/CartContext';

export function CheckoutPage() {
  const { lines, clear } = useCart();
  const [message, setMessage] = useState('');

  const order = async () => {
    try {
      await sendOrder(lines);
      clear();
      setMessage('Thank you for your order');
    } catch (error) {
      setMessage((error as Error).message);
    }
  };

  return (
    <main>
      <h1>Checkout</h1>
      <CartSummary />
      <Button onClick={order} disabled={lines.length === 0}>Place order</Button>
      <p>{message}</p>
    </main>
  );
}
`,
  'src/pages/OrdersPage.tsx': `import { useEffect, useState } from 'react';
import { fetchOrders } from '../api/client';
import { Price } from '../components/Price';

export function OrdersPage() {
  const [orders, setOrders] = useState<any[]>([]);
  useEffect(() => {
    fetchOrders().then(setOrders);
  }, []);
  return (
    <main>
      <h1>Your orders</h1>
      {orders.map((order) => (
        <p key={order.id}>
          {order.status} <Price amount={order.total} />
        </p>
      ))}
    </main>
  );
}
`,
  'src/pages/LoginPage.tsx': `import { useState } from 'react';
import { requestLogin } from '../api/client';
import { Button } from '../components/Button';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const signIn = async () => {
    localStorage.setItem('session', await requestLogin(email, password));
  };

  return (
    <main>
      <h1>Sign in</h1>
      <input value={email} onChange={(event) => setEmail(event.target.value)} />
      <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
      <Button onClick={signIn}>Sign in</Button>
    </main>
  );
}
`,
};

const COMMITS: [daysAgo: number, author: string, message: string, files: string[]][] = [
  [0, 'Mira', 'Show order status on the orders page', ['src/pages/OrdersPage.tsx', 'server/services/orderService.ts']],
  [1, 'Jon', 'Fix total when the cart has several copies', ['server/services/priceService.ts', 'server/__tests__/priceService.test.ts', 'src/context/CartContext.tsx']],
  [3, 'Mira', 'Return books to stock when an order is cancelled', ['server/services/stockService.ts', 'server/services/orderService.ts']],
  [4, 'Mira', 'Send a receipt after an order', ['server/services/emailService.ts', 'server/services/orderService.ts']],
  [8, 'Jon', 'Search books by title', ['server/services/bookService.ts', 'server/controllers/bookController.ts']],
  [11, 'Asha', 'Free delivery for large orders', ['server/services/priceService.ts', 'server/config.ts']],
  [12, 'Mira', 'Check stock before placing an order', ['server/services/stockService.ts', 'server/services/orderService.ts']],
  [16, 'Asha', 'Add checkout page', ['src/pages/CheckoutPage.tsx', 'src/api/client.ts', 'src/App.tsx']],
  [19, 'Jon', 'Keep the cart while moving between pages', ['src/context/CartContext.tsx', 'src/App.tsx']],
  [25, 'Mira', 'Add accounts and sign in', ['server/services/authService.ts', 'server/middleware/requireAuth.ts', 'src/pages/LoginPage.tsx', 'src/api/client.ts']],
];

export const sampleHistory = (): CommitHistory => ({
  commits: COMMITS.map(([daysAgo, author, message, files], index) => ({
    hash: `sample${COMMITS.length - index}`,
    author,
    message,
    files,
    date: new Date(Date.now() - daysAgo * 86_400_000 - 3_600_000 * 3).toISOString(),
  })),
});
