import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

ChartJS.defaults.font.family = 'Inter, Poppins, ui-sans-serif';
ChartJS.defaults.color = '#E5E7EB';

export default ChartJS;
