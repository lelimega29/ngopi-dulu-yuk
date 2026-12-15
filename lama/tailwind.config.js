module.exports = {
    content: ['./index.html', './app.js', './data.js'],
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                kopi: { 50: '#FFF8F0', 100: '#FBEBD9', 200: '#F3D3B0', 300: '#E2B07F', 500: '#B5652B', 600: '#8A4A20', 700: '#6B3A1E', 800: '#4A2814', 900: '#2A170C', 950: '#1A0E07' },
                crema: { 300: '#FFB38A', 400: '#FF8A4C', 500: '#F26B2A', 600: '#C2410C' }
            },
            fontFamily: { sans: ['Outfit', 'sans-serif'], display: ['Fraunces', 'serif'] }
        }
    }
};
