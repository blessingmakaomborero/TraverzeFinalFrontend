
/** @type {import('tailwindcss').Config} */ 
module.exports = {
  content: [
    './public/index.html',
    "./src/**/*.{react,js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        trv: {
          navy: '#0D47A1',
          ink: '#0A1628',
          muted: '#5B6B75',
          focus: '#2AA7FF',
        },
      },
      minHeight: {
        touch: '44px',
        cta: '48px',
      },
    },
    screens: {
      'xl': {'max': '1200px'},
      'lg': {'max': '991px'},
      'md': {'max': '767px'},
      'sm': {'max': '550px'},
      'xsm': {'max': '425px'},
    }
  },
  plugins: [
    require('@tailwindcss/forms')({ strategy: 'class' }),
  ],
}
