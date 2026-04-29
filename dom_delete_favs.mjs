import puppeteer from 'puppeteer';
import config from './config.js';

async function main() {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox'],
    timeout: 180000
  });

  try {
    const page = await browser.newPage();
    await page.goto('https://www.amap.com/', { waitUntil: 'networkidle2', timeout: 30000 });

    // 注入 Cookie
    await page.setCookie(...config.amap.split(';').map(c => {
      const [name, value] = c.trim().split('=');
      return { name, value, domain: '.amap.com', path: '/', secure: true };
    }));

    // 访问收藏夹页面
    await page.goto('https://www.amap.com/wangge/', { waitUntil: 'networkidle2', timeout: 30000 });
    console.log('✅ 已打开收藏夹页面');

    // 等待页面加载完成
    await new Promise(r => setTimeout(r, 3000));

    // 在页面内执行：滚动查找 + 右键删除
    const result = await page.evaluate(async () => {
      return new Promise((resolve) => {
        const targetKeywords = ['炮兵团', '罗浮山 124 师师部', '教导队', '370 团', '42 军炮一师师本部', '装甲团'];
        let deleted = 0;
        let scrollCount = 0;
        const maxScrolls = 30;

        const findAndDelete = () => {
          if (scrollCount++ >= maxScrolls) {
            resolve({ deleted, reason: '达到最大滚动次数' });
            return;
          }

          // 查找包含目标关键词的元素
          const allText = document.body.innerText;
          const found = targetKeywords.filter(kw => allText.includes(kw));

          if (found.length === 0 && scrollCount > 5) {
            resolve({ deleted, reason: '未找到目标' });
            return;
          }

          // 查找所有收藏项卡片
          const cards = Array.from(document.querySelectorAll('[class*="item"], [class*="card"], .list-item'))
            .filter(el => {
              const text = el.textContent?.trim();
              return text && text.length > 3 && text.length < 100;
            });

          console.log(`当前页面找到 ${cards.length} 个收藏项`);

          // 检查每个卡片
          for (const card of cards) {
            const text = card.textContent.trim();
            const match = targetKeywords.some(kw => text.includes(kw));

            if (match) {
              console.log(`找到目标：${text.substring(0, 30)}`);

              // 查找删除按钮（通常在卡片内或右键菜单）
              const delBtn = card.querySelector('[class*="del"], [class*="trash"], [class*="delete"], .btn-del');

              if (delBtn) {
                delBtn.click();
                deleted++;
                console.log(`点击删除：${text.substring(0, 20)}`);
              } else {
                // 尝试右键菜单
                card.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
                setTimeout(() => {
                  const menuDel = document.querySelector('[class*="del"], [class*="delete"]');
                  if (menuDel) {
                    menuDel.click();
                    deleted++;
                  }
                }, 500);
              }
            }
          }

          // 滚动加载更多
          window.scrollTo(0, document.body.scrollHeight);
          setTimeout(findAndDelete, 2000);
        };

        findAndDelete();
      });
    });

    console.log(`\n✅ DOM 操作删除完成：${result.deleted} 个`);
    console.log(`结束原因：${result.reason}`);

  } finally {
    await browser.close();
  }
}

main().catch(console.error);