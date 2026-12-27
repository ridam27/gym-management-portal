import './globals.css';

export const metadata = {
  title: 'Ironforge Admin | Membership & Operations',
  description: 'Private gym administration and membership management console.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-obsidian font-sans text-zinc-100 antialiased">
        {children}
      </body>
    </html>
  );
}
