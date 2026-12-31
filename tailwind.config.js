/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        comic: {
          bg: '#FFF8E7',
          ink: '#111111',
          yellow: '#FFD43B',
          red: '#FF6B6B',
          blue: '#4DABF7',
          green: '#51CF66',
          purple: '#B197FC',
          orange: '#FFA94D',
          white: '#FFFFFF',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', '"Lexend Mega"', 'sans-serif'],
        mega: ['"Lexend Mega"', '"Space Grotesk"', 'sans-serif'],
        body: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        brutal: '4px 4px 0px #000000',
        'brutal-sm': '2px 2px 0px #000000',
        'brutal-md': '3px 3px 0px #000000',
        'brutal-lg': '6px 6px 0px #000000',
        'brutal-xl': '8px 8px 0px #000000',
      },
    },
  },
  plugins: [],
};
