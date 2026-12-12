// Offline cosine-weighted diffuse path tracer for Cutline's static street proxies.
// Coordinates match Three.js (metres, Y up, view down -Z). PPM rows start at z=0.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <string>
#include <thread>
#include <vector>
#include <atomic>
#include <iostream>

struct V {
  float x,y,z;
  V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
  V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
  V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
  V operator*(float t)const{return {x*t,y*t,z*t};}
};
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
V unit(V a){return a*(1/std::sqrt(dot(a,a)));}
struct RNG {
  uint32_t x;
  float operator()(){x^=x<<13;x^=x>>17;x^=x<<5;return (x>>8)*(1.f/16777216.f);}
  V cosine(V n) {
    float a=6.2831853f*(*this)(), r=std::sqrt((*this)());
    V t=unit(cross(n,std::abs(n.x)<.8f?V{1,0,0}:V{0,1,0}));
    return t*(r*std::cos(a))+cross(n,t)*(r*std::sin(a))+n*std::sqrt(1-r*r);
  }
};
struct Box{V lo,hi,rho,emission;};
struct Scene{
  V sky;
  std::vector<Box> boxes;
  void box(V p,V size,V albedo,V emission={}){
    boxes.push_back({p-size*.5f,p+size*.5f,albedo,emission});
  }
  V trace(V p,V d,RNG& r,int depth)const{
    V inv={1/d.x,1/d.y,1/d.z};
    float nearest=1e5f;
    const Box* hit=nullptr;
    V n={};
    for(const auto& b:boxes){
      V a=(b.lo-p)*inv, c=(b.hi-p)*inv;
      float x=std::min(a.x,c.x),y=std::min(a.y,c.y),z=std::min(a.z,c.z);
      float t=std::max(x,std::max(y,z));
      if(t<.0001f||t>=nearest||t>std::min(std::max(a.x,c.x),std::min(std::max(a.y,c.y),std::max(a.z,c.z)))) continue;
      hit=&b; nearest=t;
      n=t==x?V{d.x>0?-1.f:1.f,0,0}:t==y?V{0,d.y>0?-1.f:1.f,0}:V{0,0,d.z>0?-1.f:1.f};
    }
    if(!hit)return sky*(.55f+.45f*std::max(0.f,d.y));
    if(!depth)return hit->emission;
    return hit->emission+hit->rho*trace(p+d*nearest+n*.001f,r.cosine(n),r,depth-1);
  }
};
Scene makeSet(int i){
  Scene s;
  s.box({0,-.15f,-15},{60,.3f,60},{.18,.17,.16});
  if(i==0){
    s.sky={.63,.47,.36};
    s.box({-11,3,-15},{6,6,24},{.62,.42,.3});
    s.box({12,4,-18},{8,8,22},{.36,.52,.53});
    s.box({7.9,4,-12},{.3,5,1},{},{4,.35,.09});
    for(int j=0;j<4;j++) for(int side:{-1,1}) s.box({side*6.5f,6,-6.f-j*6},{.45f,12,.45f},{.28,.24,.18});
  }else if(i==1){
    s.sky={.28,.36,.50};
    for(int j=0;j<3;j++) for(int side:{-1,1})
      s.box({side*9.f,2.4f,-10.f-j*6},{4.6f,4.8f,5.95f},j==0?V{.55,.16,.09}:V{.1,.31,.35});
    s.box({5,6,-11},{2,.2,3},{},{6,3.1,1.1});
    s.box({-7,7,-21},{3,.2,3},{},{4,3.7,3.2});
  }else{
    s.sky={.04,.06,.115};
    s.box({-6,4.7,-14},{10,.32,8},{.33,.46,.47});
    for(int j=0;j<3;j++){
      s.box({-9.f+3*j,1.18,-14},{1.2,2.36,.9},{.6,.19,.16});
      s.box({-9.f+3*j,4.5,-14},{2.4,.1,6},{},{.75,4.1,3.8});
    }
    s.box({11,2.5,-16},{10,5,13},{.44,.24,.2});
    s.box({8.7,2,-9.4},{5,1.7,.1},{},{3.8,1.24,.42});
    s.box({8,4,-9.2},{8,.47,.3},{},{10,.28,2.1});
  }
  return s;
}
int main(int argc,char**argv){
  if(argc!=2)return 1;
  constexpr int N=128, samples=384;
  for(int i=0;i<3;i++){
    Scene scene=makeSet(i);
    std::vector<unsigned char> pixels(N*N*3);
    std::atomic<int> next{0};
    auto worker=[&](){
      for(int j;(j=next++)<N*N;){
        RNG rng{uint32_t(j+1)*2654435761u};
        V radiance{};
        for(int k=0;k<samples;k++){
          V p={((j%N+rng())/N-.5f)*24,.012f,-(j/N+rng())/N*32};
          radiance=radiance+scene.trace(p,rng.cosine({0,1,0}),rng,3);
        }
        int idx=j*3;
        for(float v:{radiance.x,radiance.y,radiance.z})
          pixels[idx++]=std::lround(255*std::sqrt(std::clamp(v/(samples*2.f),0.f,1.f)));
      }
    };
    std::vector<std::thread> pool;
    for(int j=0;j<8;j++)pool.emplace_back(worker);
    for(auto& t:pool)t.join();
    std::ofstream out(std::string(argv[1])+"/"+std::to_string(i)+".ppm",std::ios::binary);
    out<<"P6\n"<<N<<" "<<N<<"\n255\n";
    out.write((const char*)pixels.data(),pixels.size());
    if(!out)return 2;
    std::cout<<"Set "<<i<<" baked\n";
  }
}
