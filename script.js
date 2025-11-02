const STORAGE_KEY = 'finance_transactions_v1';
const descEl = document.getElementById('desc');
const amountEl = document.getElementById('amount');
const typeEl = document.getElementById('type');
const addBtn = document.getElementById('addBtn');
const txTableBody = document.querySelector('#txTable tbody');
const balanceEl = document.getElementById('balance');
const incomeTotalEl = document.getElementById('totalIncome');
const expenseTotalEl = document.getElementById('totalExpense');
const summaryEl = document.getElementById('summary');
const chartCardEl = document.getElementById('chartCard');
let txChart = null;
let displayedBalance = 0;

let transactions = [];

function load(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    transactions = raw ? JSON.parse(raw) : [];
  }catch(e){transactions = []}
}
function save(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function formatCurrency(n){
  return n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2});
}

function calcBalance(){
  return transactions.reduce((s,t)=> s + (t.type==='income'? t.amount : -t.amount), 0);
}

function calcTotals(){
  return transactions.reduce((acc,t)=>{
    if(t.type==='income') acc.income += t.amount; else acc.expenses += t.amount;
    return acc;
  }, {income:0, expenses:0});
}

function render(){
  txTableBody.innerHTML = '';
  transactions.forEach((t, idx)=>{
    const tr = document.createElement('tr');
    tr.dataset.index = idx;
    tr.innerHTML = `
      <td class="desc">${escapeHtml(t.desc)}</td>
      <td class="amount ${t.type==='income'?'income':'expense'}">${formatCurrency(t.amount)}</td>
      <td class="type">${t.type==='income'? 'Income' : 'Expense'}</td>
      <td><button class="delete" data-index="${idx}" aria-label="Delete">✕</button></td>
    `;
    txTableBody.appendChild(tr);
    // trigger add animation
    requestAnimationFrame(()=>{ tr.classList.add('added'); setTimeout(()=>tr.classList.remove('added'), 600); });
  });

  const bal = calcBalance();
  animateBalance(displayedBalance, bal, 650);

  const {income, expenses} = calcTotals();
  if (incomeTotalEl) incomeTotalEl.textContent = formatCurrency(income);
  if (expenseTotalEl) expenseTotalEl.textContent = formatCurrency(expenses);
  updateChart(income, expenses);
  // fade-in reveal for metric cards and chart
  document.querySelectorAll('.metric-card').forEach(el=>{
    el.classList.remove('reveal'); void el.offsetWidth; el.classList.add('reveal');
  });
  if (chartCardEl){ chartCardEl.classList.remove('reveal'); void chartCardEl.offsetWidth; chartCardEl.classList.add('reveal'); }
}

function addTransaction(){
  const desc = descEl.value.trim();
  const amount = parseFloat(amountEl.value);
  const type = typeEl.value;
  if(!desc || !amount || isNaN(amount)){
    // simple validation: ignore empty/invalid
    flashInvalid();
    return;
  }
  const tx = {desc,amount,type, id:Date.now()};
  transactions.unshift(tx);
  save();
  render();
  descEl.value=''; amountEl.value=''; descEl.focus();
}

function deleteTransaction(index){
  // animate removal
  const tr = txTableBody.querySelector(`tr[data-index="${index}"]`);
  if(tr){
    tr.classList.add('removed');
    setTimeout(()=>{
      transactions.splice(index,1);
      save();
      render();
    },300);
  } else {
    transactions.splice(index,1);
    save(); render();
  }
}

function escapeHtml(s){return s.replace(/[&<>"']/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c]);}

function flashInvalid(){
  addBtn.animate([{transform:'scale(1)'},{transform:'scale(0.98)'},{transform:'scale(1)'}],{duration:220});
}

// events
addBtn.addEventListener('click', addTransaction);

txTableBody.addEventListener('click', (e)=>{
  if(e.target.matches('.delete')){
    const idx = Number(e.target.dataset.index);
    deleteTransaction(idx);
  }
});

// init
load(); render();

// helpers
function animateBalance(from, to, duration=600){
  const start = performance.now();
  const diff = to - from;
  if (Math.abs(diff) < 0.005){
    displayedBalance = to;
    balanceEl.textContent = `Total Balance: ${formatCurrency(to)}`;
    return;
  }
  balanceEl.classList.add('pulse');
  function step(now){
    const t = Math.min(1, (now - start)/duration);
    // easeOutCubic
    const eased = 1 - Math.pow(1 - t, 3);
    const value = from + diff * eased;
    balanceEl.textContent = `Total Balance: ${formatCurrency(value)}`;
    if (t < 1){
      requestAnimationFrame(step);
    } else {
      displayedBalance = to;
      balanceEl.textContent = `Total Balance: ${formatCurrency(to)}`;
      // remove pulse after animation ends
      setTimeout(()=> balanceEl.classList.remove('pulse'), 100);
    }
  }
  requestAnimationFrame(step);
}

function updateChart(income, expenses){
  const ctx = document.getElementById('txChart');
  if (!ctx || typeof Chart === 'undefined') return;
  const data = [Math.max(0, income), Math.max(0, expenses)];
  if (!txChart){
    txChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Income','Expenses'],
        datasets: [{
          data,
          backgroundColor: ['#00ffcc','#ff3366'],
          borderWidth: 0,
          hoverOffset: 6,
        }]
      },
      options: {
        responsive: true,
        cutout: '62%',
        plugins: {
          legend: {position:'bottom', labels:{color:'#9aa0b4', boxWidth:12, usePointStyle:true}},
          tooltip: {callbacks:{ label: (ctx)=> `${ctx.label}: ${formatCurrency(ctx.parsed)}` }}
        }
      }
    });
  } else {
    txChart.data.datasets[0].data = data;
    txChart.update();
  }
}
