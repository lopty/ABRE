import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { BrowserRouter } from 'react-router-dom';
import theme from '@/nickelfox-theme/theme';
import MainLayout from '@/nickelfox-components/layouts/main-layout';
import NickelfoxDashboardReal from '@/nickelfox-pages/NickelfoxDashboardReal';

const NickelfoxReal = () => {
  return (
    <BrowserRouter>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <MainLayout>
          <NickelfoxDashboardReal />
        </MainLayout>
      </ThemeProvider>
    </BrowserRouter>
  );
};

export default NickelfoxReal;
