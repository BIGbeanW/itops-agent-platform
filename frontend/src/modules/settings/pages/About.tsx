import { Navigate } from 'react-router-dom';
import { APP_COPYRIGHT, APP_VERSION } from '../../../contexts/BrandContext';

export function AboutRedirect() {
  return <Navigate to="/settings?tab=about" replace />;
}

export default function About() {
  return (
    <div className="space-y-8 max-w-4xl">
      <section>
        <h3 className="text-lg font-semibold text-text-primary mb-4">关于</h3>
        <div className="flex flex-wrap gap-x-8 gap-y-2 rounded-lg border border-border bg-background px-4 py-3 text-sm">
          <div>
            <span className="text-text-secondary mr-2">版本</span>
            <span className="font-semibold text-text-primary">{APP_VERSION}</span>
          </div>
          <div>
            <span className="text-text-secondary mr-2">版权</span>
            <span className="font-semibold text-text-primary">{APP_COPYRIGHT}</span>
          </div>
        </div>
      </section>

      <section className="border-t border-border pt-6 space-y-4 text-sm text-text-secondary leading-relaxed">
            <div>
              <h3 className="text-lg font-semibold text-text-primary mb-1">加入社区</h3>
              <p>因兴趣和热爱相聚，一起打造好用的开源 AI 运维平台</p>
            </div>

            <div className="max-w-md">
              <img
                src="/wechaterweima.png"
                alt="微信公众号名片"
                className="w-full rounded-md border border-border"
              />
              <p className="text-xs text-text-muted mt-2">扫码关注公众号，加入项目交流群</p>
            </div>

            <p>
              👋 欢迎加入 <span className="text-text-primary font-medium">AIOps Agent Platform</span> 项目群，最新代码在{' '}
              <code className="bg-background px-1.5 py-0.5 rounded text-xs font-mono">dev</code> 分支。
            </p>

            <div className="space-y-1">
              <p>
                ✨ 在线演示：
                <a href="https://agentdemo-0mwug01t6.maozi.io/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  agentdemo-0mwug01t6.maozi.io
                </a>
              </p>
              <p>
                📚 文档手册：
                <a href="https://aiopsdoc-0mwug01t6.maozi.io/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  aiopsdoc-0mwug01t6.maozi.io
                </a>
              </p>
            </div>

            <div>
              <p className="text-text-primary font-medium mb-1">💡 开发初心</p>
              <p>
                开发这个项目的初心不是为了利益，是为了解放运维。趁着 AI
                的东风，真正把 AI
                和运维的场景落地，帮大家从繁琐、重复、无意义的工作里解放出来。做一个真正好用、能解决实际问题的免费开源平台，让大家可以多陪陪家人，多做点自己真正喜欢的事。
              </p>
              <p className="mt-2 text-orange-600 dark:text-orange-400 font-medium">
                ⚠️ 注意：不允许闭源二次开发、打包销售、SaaS 化运营等商业用途，承诺永久开源！
              </p>
            </div>

            <div className="space-y-1">
              <p>💡 所有想法、建议、需求、Bug，统一到这里提：</p>
              <p>
                <a href="https://github.com/qinshihu/itops-agent-platform/issues" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  github.com/qinshihu/itops-agent-platform/issues
                </a>
              </p>
            </div>

            <div className="space-y-1 text-text-muted">
              <p>
                • 所有二开请基于最新 <code className="bg-background px-1 py-0.5 rounded text-xs font-mono">dev</code> 分支开发，统一接口与界面风格
              </p>
              <p>• 所有需求、bug、建议统一提在 GitHub Issues，群内只做讨论</p>
              <p>• 提交代码：Fork 仓库 → 开发 → 提 PR</p>
            </div>

            <p className="text-text-muted italic">
              每行代码、每个反馈、每条建议，都在让这个项目变得更好。我们素未谋面，却能凭着兴趣热爱共同的想法一起创造有价值有意义的东西。学习成长，做好一件事，期待每一位同行的参与！
            </p>
      </section>
    </div>
  );
}
