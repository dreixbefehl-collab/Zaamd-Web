// Exact author-approved dialogue. null portrait is a special interactive scene.
export const NEW_YEAR_INTRO=Object.freeze([
 ['アーツ','いやー、新年あけましたね！','fighter'],
 ['レイ','みんなでおみくじを引くのよ。さあ、あなたもこっちにきて！','attendant'],
 ['オース','おい、早くこっちに来い。私より遅いじゃないか。','scholar'],
 ['ギル','まさか、おみくじを買うチップを持ってないんじゃないだろうな。','officer'],
 ['ブル','これはこれは、貧乏人の{player}君じゃないか。貧乏な君にはお年玉をあげよう。','knight'],
 ['','お年玉を開ける',null,'gift'],
 ['','',null,'gift-result'],
 ['アーツ','たったの10チップかい！！','fighter'],
 ['レイ','かわいそ～！！','attendant'],
 ['アーキン','ははは！10チップ！はは！','king'],
 ['ブル','感謝するんだな。','knight'],
 ['ファン','さ、君の最初で最後の激レアおみくじよ！感謝しなさい！','general'],
 ['','',null,'choice']
].map(Object.freeze));
export const NEW_YEAR_DRAW=Object.freeze([
 ['','',null,'fortune'],
 ['{player}','カード……？',null,'display-card'],
 ['レイ','わー！超レアカードよ！それ！','attendant'],
 ['オース','良かったな。おみくじで超レアカードでて。','scholar'],
 ['アーツ','やーいやーい！おみくじで超レアカードでてやんの！','fighter'],
 ['アーキン','ははは！あはははは！','king'],
 ['ブル','今日も楽しかったな。帰るぞ。','knight'],
 ['ジェイク','俺は！？','guard']
].map(Object.freeze));
export const NEW_YEAR_LEAVE=Object.freeze([
 ['アーキン','うひょー！！！激レアカード出たァ！！！！','king'],
 ['アーツ','なんだよ激レアカードって……おみくじだろ？','fighter'],
 ['ファン','ちょっと見せてみなさいよ！','general'],
 ['ファン','こ、これは……。','general'],
 ['','','card:bull-master'],
 ['アーツ','ブルかいッ！！','fighter'],
 ['ブル','どれどれ……。ほう、この装飾、拵え、文面、どれをとっても最高峰……。良かったな！アーキン！','knight'],
 ['アーキン','やったァーー！！(涙)','king'],
 ['ファン','帰るまでがおみくじよ。さ、帰りましょ。','general'],
 ['ジェイク','俺は！？','guard']
].map(Object.freeze));
export const giftResult=(name,member)=>member?name+'は\nお年玉として\n10CHIP貰った！':'名無しの騎士は\nプレイヤー登録を\nしてないので\nお年玉の\n10チップを\n貰えなかった！';
