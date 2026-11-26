import './globals.css';
export const metadata = { title: 'Room Management' };
export default function Root({ children }) {
  return (<html lang="en"><head>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" />
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css" />
  </head><body>{children}</body></html>);
}
