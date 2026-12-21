module.exports = {
    content: ['./index.html', './app.js', './data.js'],
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                kopi: { 50: '#FAF7F2', 100: '#F1EBE1', 200: '#E4D8C6', 300: '#C9B79C', 500: '#8C7356', 600: '#6B5843', 700: '#4A3F35', 800: '#2C2622', 900: '#1A1714', 950: '#110F0D' },
                crema: { 300: '#E8D3A8', 400: '#D4B37A', 500: '#A8823F', 600: '#85662F' }
            },
            fontFamily: { sans: ['Plus Jakarta Sans', 'sans-serif'], display: ['Playfair Display', 'serif'] }
        }
    }
};
