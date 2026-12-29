import {sleepMinutes,sleepLog,sleepKey} from './sleep';
test.each([['23:30','07:15',15,450],['01:10','08:20',0,430],['22:59','00:00',0,61],['08:00','08:00',0,null],['25:00','01:00',0,null],['00:00','02:00',120,null],['23:00','08:00',-1,null]])('sono %s até %s, acordado %s',(a,b,c,n)=>expect(sleepMinutes(a,b,c)).toBe(n));
test('sono separado por perfil',()=>{
 localStorage.setItem(sleepKey(4),JSON.stringify({goal:9,entries:{}}));
 expect(sleepLog(4).goal).toBe(9);expect(sleepLog(2).goal).toBe(8);
});
