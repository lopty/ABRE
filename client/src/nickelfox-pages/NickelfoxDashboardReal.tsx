import { ReactElement, Suspense, lazy } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';

// Lazy load components for better performance
const CustomerFulfillment = lazy(() => import('@/nickelfox-components/sections/dashboard/customer-fulfilment/CustomerFulfillment'));
const VisitorInsights = lazy(() => import('@/nickelfox-components/sections/dashboard/visitor-insights/VisitorInsights'));
const TodaysSales = lazy(() => import('@/nickelfox-components/sections/dashboard/todays-sales/TodaysSales'));
const TopProducts = lazy(() => import('@/nickelfox-components/sections/dashboard/top-products/TopProducts'));
const TrendingNow = lazy(() => import('@/nickelfox-components/sections/dashboard/trending-now/TrendingNow'));
const Customers = lazy(() => import('@/nickelfox-components/sections/dashboard/customers/Customers'));
const Earnings = lazy(() => import('@/nickelfox-components/sections/dashboard/earnings/Earnings'));
const Level = lazy(() => import('@/nickelfox-components/sections/dashboard/level/Level'));

const LoadingFallback = () => (
  <Box display="flex" alignItems="center" justifyContent="center" p={3}>
    <CircularProgress size={20} sx={{ mr: 1 }} />
    <Typography variant="body2">Loading...</Typography>
  </Box>
);

const Dashboard = (): ReactElement => {
  return (
    <>
      <Box display="grid" gridTemplateColumns="repeat(12, 1fr)" gap={3.5}>
        <Box gridColumn={{ xs: 'span 12', '2xl': 'span 8' }} order={{ xs: 0 }}>
          <Suspense fallback={<LoadingFallback />}>
            <TodaysSales />
          </Suspense>
        </Box>
        <Box gridColumn={{ xs: 'span 12', lg: 'span 4' }} order={{ xs: 1, '2xl': 1 }}>
          <Suspense fallback={<LoadingFallback />}>
            <Level />
          </Suspense>
        </Box>
        <Box gridColumn={{ xs: 'span 12', lg: 'span 8' }} order={{ xs: 2, '2xl': 2 }}>
          <Suspense fallback={<LoadingFallback />}>
            <TopProducts />
          </Suspense>
        </Box>
        <Box
          gridColumn={{ xs: 'span 12', md: 'span 6', xl: 'span 4' }}
          order={{ xs: 3, xl: 3, '2xl': 3 }}
        >
          <Suspense fallback={<LoadingFallback />}>
            <CustomerFulfillment />
          </Suspense>
        </Box>
        <Box
          gridColumn={{ xs: 'span 12', md: 'span 6', xl: 'span 4' }}
          order={{ xs: 4, xl: 5, '2xl': 4 }}
        >
          <Suspense fallback={<LoadingFallback />}>
            <Earnings />
          </Suspense>
        </Box>
        <Box gridColumn={{ xs: 'span 12', xl: 'span 8' }} order={{ xs: 5, xl: 4, '2xl': 5 }}>
          <Suspense fallback={<LoadingFallback />}>
            <VisitorInsights />
          </Suspense>
        </Box>
        <Box
          gridColumn={{ xs: 'span 12', xl: 'span 8', '2xl': 'span 6' }}
          order={{ xs: 6, '2xl': 6 }}
        >
          <Suspense fallback={<LoadingFallback />}>
            <TrendingNow />
          </Suspense>
        </Box>
        <Box gridColumn={{ xs: 'span 12', '2xl': 'span 6' }} order={{ xs: 7 }}>
          <Suspense fallback={<LoadingFallback />}>
            <Customers />
          </Suspense>
        </Box>
      </Box>
    </>
  );
};

export default Dashboard;
