(() => {
  'use strict';
  const { saved, text } = window.site;
  const panel = document.querySelector('#fortune');
  const field = id => panel.querySelector('#' + id);
  // Each pair is an original research fortune. Both languages share a single draw.
  const readings = [
    [['灵光一现','Aha moment'], ['卡了三天的问题，可能差的就是把图转过来再看一眼。','Try looking at that stubborn problem from the other side of the whiteboard.'], ['画一张草图','Sketching the idea'],['盯着空白文档','Staring at a blank page']],
    [['稳中有升','Steady gains'],['今天最漂亮的曲线，可能来自一个最简单的对照组。','The simplest baseline might give you the most interesting curve today.'],['做减法','Removing one variable'],['一口气改五个参数','Changing five settings at once']],
    [['拨云见数','Clear signals'],['把平均数拆开看。某一小组样本可能藏着整篇论文的故事。','Look beyond the average. A single group of examples may hold the story of your paper.'],['细看失败案例','Inspecting failure cases'],['只看总分','Reading only the final score']],
    [['宜早收工','Early finish'],['灵感正在排队。出去走一圈，给它留点进门的空间。','An idea is waiting for a little quiet. Take it for a walk.'],['散步，早点睡','Fresh air and an early night'],['睡前再开一组实验','One more run at bedtime']],
    [['柳暗花明','Hidden clue'],['今天的贵人，可能是半年前给自己留注释的你。','Your most helpful collaborator today may be the person who wrote that comment six months ago.'],['翻看实验记录','Revisiting your notes'],['把新文件命名为 final3','Naming a file final3']],
    [['下笔有神','Good writing day'],['先用一句话讲清楚你发现了什么，摘要就有了开头。','Tell a colleague what you found in one sentence. There is your opening line.'],['重写第一段','Rewriting the first paragraph'],['反复挑字体','Comparing fonts for an hour']],
    [['恰逢其时','Good timing'],['今天有个好问题值得当面问。带着一张图去找人聊聊。','One good question deserves a conversation. Take a figure along.'],['找同伴讨论','A whiteboard conversation'],['独自纠结缩写','Agonizing over an acronym']],
    [['关键一帧','The key frame'],['从长视频里挑出决定答案的那一帧，也试着从今天的待办里挑出最重要的一件。','Find the one frame that answers the question. Then pick the one task that matters today.'],['专心做一件事','Finishing one thing'],['同时开十个窗口','Opening ten windows']],
    [['算力上签','GPU luck'],['排队时先用一小批数据跑通，等到卡空出来就能从容开工。','A tiny batch can catch a big mistake before the GPU becomes available.'],['检查显存和日志','Checking memory and logs'],['把批量直接翻倍','Doubling the batch size']],
    [['有迹可循','On the trail'],['留意第一条报错，后面几十行可能只是在附和。','The first error may have something to say. The next fifty could just be echoes.'],['写最小复现','A minimal example'],['先重装整个环境','Reinstalling everything']],
    [['豁然开朗','Fresh perspective'],['把方法讲给隔壁方向的同学听，你会知道哪句话需要重写。','Explain your method to someone in another field. The first question may improve your paper.'],['讲人话','Plain language'],['堆叠术语','A pile of jargon']],
    [['温故知新','A second look'],['重读一篇熟悉的论文。这次可以从局限性那一段开始。','Revisit a familiar paper. Start with its limitations this time.'],['重读旧文','Rereading a favorite paper'],['只收藏不打开','Collecting unopened PDFs']],
    [['一针见血','One sharp edit'],['今天删掉的那句话，可能让整段话更有说服力。','A well-chosen cut could make the whole paragraph more convincing.'],['精简图注','Shortening a caption'],['给结论再加三个形容词','Adding three more adjectives']],
    [['心有灵犀','Two minds'],['问问合作者最意外的实验结果是什么。你们的答案可能很不一样。','Ask your coauthor which result surprised them most. Compare notes.'],['交换想法','Comparing interpretations'],['猜测对方的想法','Guessing what others think']],
    [['开卷有益','Useful detour'],['今天的灵感可能藏在不常读的那个领域。','Your next useful idea may come from a field you rarely read about.'],['读一篇跨学科论文','An unfamiliar journal'],['只刷热门榜单','Refreshing the trending list']],
    [['留有后手','Backup luck'],['今天值得保存的，除了模型权重，还有让它跑起来的那条命令。','Save the command that trained the model along with its weights. Future you will be delighted.'],['备份实验配置','Saving the configuration'],['覆盖唯一的检查点','Overwriting the only checkpoint']],
    [['一目了然','A clean figure'],['把图缩到论文单栏的宽度，看看还能认出几条线。','Shrink the plot to a single column. Can you still tell the lines apart?'],['直接标注曲线','Labeling lines directly'],['靠九种蓝色区分方法','Nine shades of blue']],
    [['意外之喜','Happy accident'],['今天最有趣的观察，可能来自那组没达到预期的实验。','The run that missed its target may offer the most interesting observation today.'],['保留异常样本','Keeping unusual examples'],['急着关掉日志','Closing the log too soon']]
  ];
  let seed = Number(saved.get('fortune-seed'));
  if (!Number.isInteger(seed) || seed < 1 || seed > 1000000) {
    seed = 1 + Math.floor(Math.random() * 1000000);
    saved.set('fortune-seed', seed);
  }
  let stamp = -1;
  let ticker;
  function draw() {
    const now = new Date();
    const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
    // Choose a different entry each day, including at month / year boundaries.
    const index = (day + seed) % readings.length;
    const [name, line, yes, no] = readings[index].map(([cn,en]) => text(en,cn));
    const date = field('ticket-date');
    date.dateTime = new Date(day * 86400000).toISOString().slice(0,10);
    date.textContent = now.toLocaleDateString(text('en-US','zh-CN'),{year:'numeric',month:'long',day:'numeric'});
    field('ticket-id').textContent = text('No. ','第 ') + String(index+1).padStart(2,'0') + text('',' 签');
    field('reading').textContent=name;
    field('insight').textContent=line;
    field('yes').textContent=yes;
    field('no').textContent=no;
    field('copied').textContent='';
    stamp = day;
  }
  panel.addEventListener('showactivity', () => {
    draw();
    clearInterval(ticker);
    ticker=setInterval(()=>{
      const now = new Date();
      if (Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()) / 86400000 !== stamp) draw();
    },1000);
  });
  panel.addEventListener('close',()=>clearInterval(ticker));
  field('copy-ticket').addEventListener('click',async()=>{
    draw();
    const note=[field('ticket-date').textContent + ' · ' + field('reading').textContent,field('insight').textContent,
      text('Try ','宜 ') + field('yes').textContent, text('Skip ','忌 ') + field('no').textContent].join('\n');
    try{
      await navigator.clipboard.writeText(note);
      field('copied').textContent=text('Copied','已复制');
    }catch{
      const range=document.createRange();
      range.selectNodeContents(field('slip'));
      const sel=window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      field('copied').textContent=text('Select Copy to save the text.','已选中文字，可手动复制。');
    }
  });
})();
