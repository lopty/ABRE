import { NewSidebar } from './NewSidebar';
import { NewTopBar } from './NewTopBar';
import EmailVerificationBanner from '../EmailVerificationBanner';
import MobileFloatingMenu from '../MobileFloatingMenu';

interface NewAppLayoutProps {
  children: React.ReactNode;
}

export const NewAppLayout: React.FC<NewAppLayoutProps> = ({ children }) => {
  return (
    <div className="flex h-screen overflow-hidden" style={{ backgroundColor: 'var(--theme-bg-secondary)' }}>
      <div className="hidden md:flex">
        <NewSidebar />
      </div>
      
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <div className="hidden md:block">
          <NewTopBar />
        </div>
        
        <EmailVerificationBanner />
        
        <div className="flex-1 overflow-y-auto overflow-x-hidden" style={{ overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch' }}>
          {children}
        </div>
      </div>

      <div className="md:hidden">
        <MobileFloatingMenu />
      </div>
    </div>
  );
};

export default NewAppLayout;
