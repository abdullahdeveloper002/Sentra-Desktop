import "@fontsource/poppins/400.css";
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "@/shared/styles/base.css"; // each module brings its own styles too

export const metadata = {
  title: "Sentra Desktop",
  description: "Monitor and control this laptop, with a local AI assistant.",
};

// Runs before the first paint, so the chosen theme and accent colour are there from the start.
const EARLY = `try{var d=document.documentElement,t=localStorage.getItem("theme"),a=localStorage.getItem("accent");if(t==="light"||t==="dark")d.dataset.theme=t;if(a&&/^[a-z]+$/.test(a)&&a!=="green")d.dataset.accent=a}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: EARLY }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
