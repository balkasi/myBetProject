import './globals.css';

export const metadata = {
  title: 'Skorio Admin',
  description: 'Skorio yönetim paneli',
};

export default function RootLayout({ children }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
